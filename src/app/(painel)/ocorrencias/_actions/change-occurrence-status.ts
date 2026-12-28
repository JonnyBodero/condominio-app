"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { occurrenceHistory, occurrences } from "@/db/schema";
import type { OccurrenceStatus } from "@/db/schema";
import { OCCURRENCE_STATUS_LABELS } from "@/lib/labels";
import { requireStaffOrAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  isValidOccurrenceTransition,
  occurrenceStatusChangeSchema,
  type OccurrenceActionResult,
  type OccurrenceStatusChangeInput,
} from "../schema";
import {
  OCCURRENCE_CONFLICT_MESSAGE,
  revalidateOccurrencePaths,
} from "./shared";

type ChangeOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "canceled" }
  | { kind: "invalid-transition"; fromStatus: OccurrenceStatus };

export async function changeOccurrenceStatusAction(
  input: OccurrenceStatusChangeInput,
): Promise<OccurrenceActionResult<{ updatedAt: string }>> {
  const user = await requireStaffOrAdminFresh();

  const validation = occurrenceStatusChangeSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, toStatus, note, expectedUpdatedAt } = validation.data;
  const trimmedNote = note.trim();
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<ChangeOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: occurrences.id,
            status: occurrences.status,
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

        if (!isValidOccurrenceTransition(current.status, toStatus)) {
          return { kind: "invalid-transition", fromStatus: current.status };
        }

        const [updated] = await transaction
          .update(occurrences)
          .set({ status: toStatus })
          .where(eq(occurrences.id, id))
          .returning({ updatedAt: occurrences.updatedAt });

        await transaction.insert(occurrenceHistory).values({
          occurrenceId: id,
          fromStatus: current.status,
          toStatus,
          changedById: user.id,
          note: trimmedNote === "" ? null : trimmedNote,
        });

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
          "Ocorrência cancelada é terminal e não pode ter o status alterado.",
        code: "INVALID_TRANSITION",
      };
    }

    if (outcome.kind === "invalid-transition") {
      return {
        success: false,
        message: `Não é possível alterar o status de ${OCCURRENCE_STATUS_LABELS[outcome.fromStatus]} para ${OCCURRENCE_STATUS_LABELS[toStatus]}.`,
        code: "INVALID_TRANSITION",
      };
    }

    revalidateOccurrencePaths(id);

    return {
      success: true,
      message: `Status atualizado para ${OCCURRENCE_STATUS_LABELS[toStatus]}.`,
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível alterar o status. Tente novamente.",
    };
  }
}
