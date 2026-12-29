"use server";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles, residentUnits, units } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { hashPassword } from "@/lib/password";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentCreateSchema,
  type ResidentActionResult,
  type ResidentCreateInput,
} from "../schema";
import {
  normalizeEmail,
  normalizePhone,
  revalidateResidentPaths,
  RESIDENT_EMAIL_EXISTS_MESSAGE,
  RESIDENT_INVITE_NOT_CONFIGURED_MESSAGE,
} from "./shared";

const INACTIVE_UNIT_ERROR = "INACTIVE_UNIT";

export async function createResidentAction(
  input: ResidentCreateInput,
): Promise<ResidentActionResult> {
  await requireAdminFresh();

  const validation = residentCreateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  if (validation.data.mode !== "PASSWORD") {
    return {
      success: false,
      message: RESIDENT_INVITE_NOT_CONFIGURED_MESSAGE,
      code: "INVITE_FAILED",
    };
  }

  const name = validation.data.name.trim();
  const email = normalizeEmail(validation.data.email);
  const phone = normalizePhone(validation.data.phone);
  const password = validation.data.password;
  const links = validation.data.links ?? [];
  const unitIds = [...new Set(links.map((link) => link.unitId))];
  const database = getDb();

  if (!password || password.length < 8) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: {
        password: ["Informe uma senha com pelo menos 8 caracteres."],
      },
    };
  }

  try {
    const [existingProfile] = await database
      .select({ id: profiles.id })
      .from(profiles)
      .where(sql`lower(${profiles.email}) = ${email}`)
      .limit(1);

    if (existingProfile) {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { email: [RESIDENT_EMAIL_EXISTS_MESSAGE] },
      };
    }

    if (unitIds.length > 0) {
      const foundUnits = await database
        .select({ id: units.id, status: units.status })
        .from(units)
        .where(inArray(units.id, unitIds));
      const activeUnitIds = new Set(
        foundUnits
          .filter((unit) => unit.status === "ATIVA")
          .map((unit) => unit.id),
      );

      if (unitIds.some((unitId) => !activeUnitIds.has(unitId))) {
        return {
          success: false,
          message:
            "Um ou mais vínculos apontam para unidades inexistentes ou inativas. Selecione apenas unidades ativas.",
          code: "VALIDATION",
          errors: {
            links: ["Selecione apenas unidades existentes e ativas."],
          },
        };
      }
    }

    const passwordHash = await hashPassword(password);
    const profileId = randomUUID();

    try {
      await database.transaction(async (transaction) => {
        if (unitIds.length > 0) {
          const activeUnits = await transaction
            .select({ id: units.id })
            .from(units)
            .where(
              and(
                inArray(units.id, unitIds),
                eq(units.status, "ATIVA"),
              ),
            );

          if (activeUnits.length !== unitIds.length) {
            throw new Error(INACTIVE_UNIT_ERROR);
          }
        }

        await transaction.insert(profiles).values({
          id: profileId,
          name,
          email,
          passwordHash,
          phone,
          role: "MORADOR",
          status: "ATIVO",
        });

        if (links.length > 0) {
          await transaction.insert(residentUnits).values(
            links.map((link) => ({
              residentId: profileId,
              unitId: link.unitId,
              linkType: link.linkType,
            })),
          );
        }
      });
    } catch (databaseError) {
      if (isUniqueViolation(databaseError)) {
        return {
          success: false,
          message: "Verifique os campos informados.",
          code: "DUPLICATE",
          errors: { email: [RESIDENT_EMAIL_EXISTS_MESSAGE] },
        };
      }

      if (
        databaseError instanceof Error &&
        databaseError.message === INACTIVE_UNIT_ERROR
      ) {
        return {
          success: false,
          message:
            "Um ou mais vínculos apontam para unidades inativas. Selecione apenas unidades ativas.",
          code: "VALIDATION",
          errors: {
            links: ["Selecione apenas unidades existentes e ativas."],
          },
        };
      }

      return {
        success: false,
        message: "Não foi possível cadastrar o morador. Tente novamente.",
        code: "CREATE_FAILED",
      };
    }

    revalidateResidentPaths();

    return {
      success: true,
      message: "Morador cadastrado com acesso ativo.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível cadastrar o morador. Tente novamente.",
      code: "CREATE_FAILED",
    };
  }
}
