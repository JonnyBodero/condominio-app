"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { units } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  unitStatusActionSchema,
  type UnitActionResult,
  type UnitStatusActionInput,
} from "../schema";
import { UNIT_CONFLICT_MESSAGE, revalidateUnitPaths } from "./shared";

type StatusOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" };

export async function setUnitStatusAction(
  input: UnitStatusActionInput,
): Promise<UnitActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = unitStatusActionSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os dados informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, status, expectedUpdatedAt } = validation.data;
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<StatusOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: units.id,
            status: units.status,
            updatedAt: units.updatedAt,
          })
          .from(units)
          .where(eq(units.id, id))
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        if (current.status === status) {
          return {
            kind: "ok",
            updatedAt: current.updatedAt.toISOString(),
          };
        }

        const [updated] = await transaction
          .update(units)
          .set({ status })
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

    revalidateUnitPaths();

    return {
      success: true,
      message:
        status === "ATIVA"
          ? "Unidade reativada com sucesso."
          : "Unidade inativada com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message:
        status === "ATIVA"
          ? "Não foi possível reativar a unidade. Tente novamente."
          : "Não foi possível inativar a unidade. Tente novamente.",
    };
  }
}
