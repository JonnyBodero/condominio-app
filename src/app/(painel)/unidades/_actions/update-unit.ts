"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { units } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  unitUpdateSchema,
  type UnitActionResult,
  type UnitUpdateInput,
} from "../schema";
import {
  DUPLICATE_UNIT_MESSAGE,
  UNIT_CONFLICT_MESSAGE,
  duplicateUnitCondition,
  normalizeUnitInput,
  revalidateUnitPaths,
} from "./shared";

type UpdateOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "duplicate" };

export async function updateUnitAction(
  input: UnitUpdateInput,
): Promise<UnitActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = unitUpdateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const data = normalizeUnitInput(validation.data);
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<UpdateOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({ id: units.id, updatedAt: units.updatedAt })
          .from(units)
          .where(eq(units.id, id))
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        const [duplicate] = await transaction
          .select({ id: units.id })
          .from(units)
          .where(
            duplicateUnitCondition(data.identification, data.block, id),
          )
          .limit(1);

        if (duplicate) {
          return { kind: "duplicate" };
        }

        const [updated] = await transaction
          .update(units)
          .set({
            identification: data.identification,
            block: data.block,
            floor: data.floor,
            notes: data.notes,
          })
          .where(eq(units.id, id))
          .returning({ updatedAt: units.updatedAt });

        return {
          kind: "ok",
          updatedAt: updated.updatedAt.toISOString(),
        };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Unidade não encontrada. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "conflict") {
      return {
        success: false,
        message: UNIT_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "duplicate") {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { identification: [DUPLICATE_UNIT_MESSAGE] },
      };
    }

    revalidateUnitPaths();

    return {
      success: true,
      message: "Unidade atualizada com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { identification: [DUPLICATE_UNIT_MESSAGE] },
      };
    }

    return {
      success: false,
      message: "Não foi possível atualizar a unidade. Tente novamente.",
    };
  }
}
