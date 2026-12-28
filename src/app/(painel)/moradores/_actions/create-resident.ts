"use server";

import { and, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles, residentUnits, units } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentCreateSchema,
  type ResidentActionResult,
  type ResidentCreateInput,
} from "../schema";
import {
  isEmailAlreadyRegisteredError,
  normalizeEmail,
  normalizePhone,
  revalidateResidentPaths,
  RESIDENT_EMAIL_EXISTS_MESSAGE,
  RESIDENT_INVITE_FAILED_MESSAGE,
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

  const name = validation.data.name.trim();
  const email = normalizeEmail(validation.data.email);
  const phone = normalizePhone(validation.data.phone);
  const links = validation.data.links ?? [];
  const unitIds = [...new Set(links.map((link) => link.unitId))];
  const database = getDb();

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

    const supabaseAdmin = createAdminClient();
    const { data: inviteData, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        data: { name },
      });

    if (inviteError || !inviteData.user) {
      if (isEmailAlreadyRegisteredError(inviteError)) {
        return {
          success: false,
          message: "Verifique os campos informados.",
          code: "DUPLICATE",
          errors: { email: [RESIDENT_EMAIL_EXISTS_MESSAGE] },
        };
      }

      return {
        success: false,
        message: RESIDENT_INVITE_FAILED_MESSAGE,
        code: "INVITE_FAILED",
      };
    }

    const authUserId = inviteData.user.id;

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
          id: authUserId,
          name,
          email,
          phone,
          role: "MORADOR",
          status: "CONVITE_PENDENTE",
        });

        if (links.length > 0) {
          await transaction.insert(residentUnits).values(
            links.map((link) => ({
              residentId: authUserId,
              unitId: link.unitId,
              linkType: link.linkType,
            })),
          );
        }
      });
    } catch (databaseError) {
      await supabaseAdmin.auth.admin
        .deleteUser(authUserId)
        .catch(() => undefined);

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
      };
    }

    revalidateResidentPaths();

    return {
      success: true,
      message: "Morador cadastrado e convite enviado com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: RESIDENT_INVITE_FAILED_MESSAGE,
      code: "INVITE_FAILED",
    };
  }
}
