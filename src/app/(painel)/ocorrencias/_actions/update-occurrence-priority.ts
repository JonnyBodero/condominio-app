"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { occurrences } from "@/db/schema";
import { requireStaffOrAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  occurrencePriorityUpdateSchema,
  type OccurrenceActionResult,
  type OccurrencePriorityUpdateInput,
} from "../schema";
import {
  OCCURRENCE_CONFLICT_MESSAGE,
  revalidateOccurrencePaths,
} from "./shared";

type UpdateOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "canceled" };

export async function updateOccurrencePriorityAction(
  input: OccurrencePriorityUpdateInput,
): Promise<OccurrenceActionResult<{ updatedAt: string }>> {
  await requireStaffOrAdminFresh();

  const validation = occurrencePriorityUpdateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, priority, expectedUpdatedAt } = validation.data;
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<UpdateOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: occurrences.id,
            status: occurrences.status,
            priority: occurrences.priority,
            updatedAt: occurrences.updatedAt,
          })
          .from(occurrences)
          .where(eq(occurrences.id, id))
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        if (current.status === "CANCELADA") {
          return { kind: "canceled" };
        }

        if (current.priority === priority) {
          return {
            kind: "ok",
            updatedAt: current.updatedAt.toISOString(),
          };
        }

        const [updated] = await transaction
          .update(occurrences)
          .set({ priority })
          .where(eq(occurrences.id, id))
          .returning({ updatedAt: occurrences.updatedAt });

        return {
          kind: "ok",
          updatedAt: updated.updatedAt.toISOString(),
        };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Ocorrência não encontrada. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "conflict") {
      return {
        success: false,
        message: OCCURRENCE_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "canceled") {
      return {
        success: false,
        message:
          "Não é possível alterar a prioridade de uma ocorrência cancelada.",
        code: "BLOCKED",
      };
    }

    revalidateOccurrencePaths(id);

    return {
      success: true,
      message: "Prioridade atualizada com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar a prioridade. Tente novamente.",
    };
  }
}
