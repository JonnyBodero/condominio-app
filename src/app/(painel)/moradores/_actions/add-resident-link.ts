"use server";

import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles, residentUnits, units } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  addResidentLinkSchema,
  type AddResidentLinkInput,
  type ResidentActionResult,
} from "../schema";
import {
  revalidateResidentPaths,
  RESIDENT_DUPLICATE_LINK_MESSAGE,
} from "./shared";

type AddLinkOutcome =
  | { kind: "ok" }
  | { kind: "resident-not-found" }
  | { kind: "unit-not-found" }
  | { kind: "unit-inactive" }
  | { kind: "duplicate" };

export async function addResidentLinkAction(
  input: AddResidentLinkInput,
): Promise<ResidentActionResult> {
  await requireAdminFresh();

  const validation = addResidentLinkSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { residentId, unitId, linkType } = validation.data;
  const database = getDb();

  try {
    const outcome = await database.transaction<AddLinkOutcome>(
      async (transaction) => {
        const [resident] = await transaction
          .select({ id: profiles.id })
          .from(profiles)
          .where(
            and(
              eq(profiles.id, residentId),
              eq(profiles.role, "MORADOR"),
            ),
          )
          .limit(1);

        if (!resident) {
          return { kind: "resident-not-found" };
        }

        const [unit] = await transaction
          .select({ id: units.id, status: units.status })
          .from(units)
          .where(eq(units.id, unitId))
          .limit(1);

        if (!unit) {
          return { kind: "unit-not-found" };
        }

        if (unit.status !== "ATIVA") {
          return { kind: "unit-inactive" };
        }

        const [existingLink] = await transaction
          .select({ id: residentUnits.id })
          .from(residentUnits)
          .where(
            and(
              eq(residentUnits.residentId, residentId),
              eq(residentUnits.unitId, unitId),
              eq(residentUnits.linkType, linkType),
            ),
          )
          .limit(1);

        if (existingLink) {
          return { kind: "duplicate" };
        }

        await transaction.insert(residentUnits).values({
          residentId,
          unitId,
          linkType,
        });

        return { kind: "ok" };
      },
    );

    if (outcome.kind === "resident-not-found") {
      return {
        success: false,
        message: "Morador não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "unit-not-found") {
      return {
        success: false,
        message: "Unidade não encontrada. Selecione outra unidade.",
        code: "VALIDATION",
        errors: { unitId: ["Unidade não encontrada."] },
      };
    }

    if (outcome.kind === "unit-inactive") {
      return {
        success: false,
        message:
          "Não é possível vincular a uma unidade inativa. Selecione uma unidade ativa.",
        code: "VALIDATION",
        errors: { unitId: ["Selecione uma unidade ativa."] },
      };
    }

    if (outcome.kind === "duplicate") {
      return {
        success: false,
        message: RESIDENT_DUPLICATE_LINK_MESSAGE,
        code: "DUPLICATE",
        errors: { unitId: [RESIDENT_DUPLICATE_LINK_MESSAGE] },
      };
    }

    revalidateResidentPaths();

    return {
      success: true,
      message: "Vínculo adicionado com sucesso.",
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        message: RESIDENT_DUPLICATE_LINK_MESSAGE,
        code: "DUPLICATE",
        errors: { unitId: [RESIDENT_DUPLICATE_LINK_MESSAGE] },
      };
    }

    return {
      success: false,
      message: "Não foi possível adicionar o vínculo. Tente novamente.",
    };
  }
}
