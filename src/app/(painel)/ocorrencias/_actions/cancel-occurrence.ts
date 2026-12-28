"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { occurrenceHistory, occurrences } from "@/db/schema";
import { requireAuthFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  occurrenceCancelSchema,
  type OccurrenceActionResult,
  type OccurrenceCancelInput,
} from "../schema";
import {
  OCCURRENCE_NOT_FOUND_MESSAGE,
  revalidateOccurrencePaths,
} from "./shared";

type CancelOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "invalid-status" };

export async function cancelOccurrenceAction(
  input: OccurrenceCancelInput,
): Promise<OccurrenceActionResult<{ updatedAt: string }>> {
  const user = await requireAuthFresh();

  if (user.role !== "MORADOR") {
    return {
      success: false,
      message: "Ação não autorizada.",
      code: "FORBIDDEN",
    };
  }

  const validation = occurrenceCancelSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os dados informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, note } = validation.data;
  const trimmedNote = note.trim();
  const database = getDb();

  try {
    const outcome = await database.transaction<CancelOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({ id: occurrences.id, authorId: occurrences.authorId, status: occurrences.status })
          .from(occurrences)
          .where(eq(occurrences.id, id))
          .for("update");

        if (!current || current.authorId !== user.id) {
          return { kind: "not-found" };
        }

        if (current.status !== "ABERTA") {
          return { kind: "invalid-status" };
        }

        const [updated] = await transaction
          .update(occurrences)
          .set({ status: "CANCELADA" })
          .where(eq(occurrences.id, id))
          .returning({ updatedAt: occurrences.updatedAt });

        await transaction.insert(occurrenceHistory).values({
          occurrenceId: id,
          fromStatus: "ABERTA",
          toStatus: "CANCELADA",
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
        message: OCCURRENCE_NOT_FOUND_MESSAGE,
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "invalid-status") {
      return {
        success: false,
        message:
          "Apenas ocorrências com status Aberta podem ser canceladas pelo morador.",
        code: "INVALID_STATUS",
      };
    }

    revalidateOccurrencePaths(id);

    return {
      success: true,
      message: "Ocorrência cancelada com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível cancelar a ocorrência. Tente novamente.",
    };
  }
}
