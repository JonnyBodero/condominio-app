"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { occurrenceComments, occurrences } from "@/db/schema";
import { requireAuthFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  occurrenceCommentCreateSchema,
  type OccurrenceActionResult,
  type OccurrenceCommentCreateInput,
} from "../schema";
import {
  OCCURRENCE_NOT_FOUND_MESSAGE,
  revalidateOccurrencePaths,
} from "./shared";

type CommentOutcome =
  | { kind: "ok" }
  | { kind: "not-found" }
  | { kind: "canceled" };

export async function addOccurrenceCommentAction(
  input: OccurrenceCommentCreateInput,
): Promise<OccurrenceActionResult> {
  const user = await requireAuthFresh();

  const validation = occurrenceCommentCreateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { occurrenceId, content } = validation.data;
  const database = getDb();

  try {
    const outcome = await database.transaction<CommentOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: occurrences.id,
            authorId: occurrences.authorId,
            status: occurrences.status,
          })
          .from(occurrences)
          .where(eq(occurrences.id, occurrenceId))
          .for("update");

        if (
          !current ||
          (user.role === "MORADOR" && current.authorId !== user.id)
        ) {
          return { kind: "not-found" };
        }

        if (current.status === "CANCELADA") {
          return { kind: "canceled" };
        }

        await transaction.insert(occurrenceComments).values({
          occurrenceId,
          authorId: user.id,
          content,
        });

        await transaction
          .update(occurrences)
          .set({ updatedAt: new Date() })
          .where(eq(occurrences.id, occurrenceId));

        return { kind: "ok" };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: OCCURRENCE_NOT_FOUND_MESSAGE,
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "canceled") {
      return {
        success: false,
        message: "Não é possível comentar em uma ocorrência cancelada.",
        code: "BLOCKED",
      };
    }

    revalidateOccurrencePaths(occurrenceId);

    return {
      success: true,
      message: "Comentário adicionado com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível adicionar o comentário. Tente novamente.",
    };
  }
}
