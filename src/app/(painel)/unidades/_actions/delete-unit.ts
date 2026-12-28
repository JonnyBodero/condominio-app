"use server";

import { count, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { fees, occurrences, residentUnits, units } from "@/db/schema";
import { isForeignKeyViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  unitDeleteSchema,
  type UnitActionResult,
  type UnitDeleteInput,
} from "../schema";
import {
  UNIT_DELETE_BLOCKED_MESSAGE,
  revalidateUnitPaths,
} from "./shared";

type DeleteOutcome =
  | { kind: "ok" }
  | { kind: "not-found" }
  | { kind: "blocked" };

export async function deleteUnitAction(
  input: UnitDeleteInput,
): Promise<UnitActionResult> {
  await requireAdminFresh();

  const validation = unitDeleteSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Unidade inválida.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id } = validation.data;
  const database = getDb();

  try {
    const outcome = await database.transaction<DeleteOutcome>(
      async (transaction) => {
        const [unit] = await transaction
          .select({ id: units.id })
          .from(units)
          .where(eq(units.id, id))
          .for("update");

        if (!unit) {
          return { kind: "not-found" };
        }

        const [linksCount] = await transaction
          .select({ total: count() })
          .from(residentUnits)
          .where(eq(residentUnits.unitId, id));
        const [feesCount] = await transaction
          .select({ total: count() })
          .from(fees)
          .where(eq(fees.unitId, id));
        const [occurrencesCount] = await transaction
          .select({ total: count() })
          .from(occurrences)
          .where(eq(occurrences.unitId, id));

        if (
          Number(linksCount?.total ?? 0) > 0 ||
          Number(feesCount?.total ?? 0) > 0 ||
          Number(occurrencesCount?.total ?? 0) > 0
        ) {
          return { kind: "blocked" };
        }

        await transaction.delete(units).where(eq(units.id, id));

        return { kind: "ok" };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Unidade não encontrada. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "blocked") {
      return {
        success: false,
        message: UNIT_DELETE_BLOCKED_MESSAGE,
        code: "BLOCKED",
      };
    }

    revalidateUnitPaths();

    return {
      success: true,
      message: "Unidade excluída com sucesso.",
    };
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      return {
        success: false,
        message: UNIT_DELETE_BLOCKED_MESSAGE,
        code: "BLOCKED",
      };
    }

    return {
      success: false,
      message: "Não foi possível excluir a unidade. Tente novamente.",
    };
  }
}
