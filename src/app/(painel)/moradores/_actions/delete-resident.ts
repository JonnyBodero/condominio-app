"use server";

import { and, count, eq } from "drizzle-orm";

import { getDb } from "@/db";
import {
  fees,
  notices,
  occurrenceComments,
  occurrenceHistory,
  occurrences,
  profiles,
  residentUnits,
} from "@/db/schema";
import { isAuthUserNotFoundError } from "@/lib/auth-errors";
import { isForeignKeyViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentIdSchema,
  type ResidentActionResult,
  type ResidentIdInput,
} from "../schema";
import {
  revalidateResidentPaths,
  RESIDENT_DELETE_BLOCKED_MESSAGE,
} from "./shared";

type DeleteOutcome =
  | { kind: "ok" }
  | { kind: "not-found" }
  | { kind: "blocked" };

export async function deleteResidentAction(
  input: ResidentIdInput,
): Promise<ResidentActionResult> {
  await requireAdminFresh();

  const validation = residentIdSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Morador inválido.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id } = validation.data;
  const database = getDb();

  try {
    const outcome = await database.transaction<DeleteOutcome>(
      async (transaction) => {
        const [resident] = await transaction
          .select({ id: profiles.id })
          .from(profiles)
          .where(and(eq(profiles.id, id), eq(profiles.role, "MORADOR")))
          .for("update");

        if (!resident) {
          return { kind: "not-found" };
        }

        const [occurrencesCount] = await transaction
          .select({ total: count() })
          .from(occurrences)
          .where(eq(occurrences.authorId, id));
        const [commentsCount] = await transaction
          .select({ total: count() })
          .from(occurrenceComments)
          .where(eq(occurrenceComments.authorId, id));
        const [historyCount] = await transaction
          .select({ total: count() })
          .from(occurrenceHistory)
          .where(eq(occurrenceHistory.changedById, id));
        const [feesCount] = await transaction
          .select({ total: count() })
          .from(fees)
          .where(eq(fees.createdById, id));
        const [noticesCount] = await transaction
          .select({ total: count() })
          .from(notices)
          .where(eq(notices.authorId, id));

        if (
          Number(occurrencesCount?.total ?? 0) > 0 ||
          Number(commentsCount?.total ?? 0) > 0 ||
          Number(historyCount?.total ?? 0) > 0 ||
          Number(feesCount?.total ?? 0) > 0 ||
          Number(noticesCount?.total ?? 0) > 0
        ) {
          return { kind: "blocked" };
        }

        await transaction
          .delete(residentUnits)
          .where(eq(residentUnits.residentId, id));
        await transaction.delete(profiles).where(eq(profiles.id, id));

        const supabaseAdmin = createAdminClient();
        const { error: authError } =
          await supabaseAdmin.auth.admin.deleteUser(id);

        if (authError && !isAuthUserNotFoundError(authError)) {
          throw new Error("AUTH_USER_DELETE_FAILED");
        }

        return { kind: "ok" };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Morador não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "blocked") {
      return {
        success: false,
        message: RESIDENT_DELETE_BLOCKED_MESSAGE,
        code: "BLOCKED",
      };
    }

    revalidateResidentPaths();

    return {
      success: true,
      message: "Morador excluído com sucesso.",
    };
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      return {
        success: false,
        message: RESIDENT_DELETE_BLOCKED_MESSAGE,
        code: "BLOCKED",
      };
    }

    return {
      success: false,
      message: "Não foi possível excluir o morador. Tente novamente.",
    };
  }
}
