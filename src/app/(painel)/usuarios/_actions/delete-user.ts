"use server";

import { count, eq } from "drizzle-orm";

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
  userIdSchema,
  type UserActionResult,
  type UserIdInput,
} from "../schema";
import {
  revalidateUserPaths,
  USER_DELETE_BLOCKED_MESSAGE,
  USER_SELF_ACTION_FORBIDDEN_MESSAGE,
} from "./shared";

type DeleteOutcome =
  | { kind: "ok" }
  | { kind: "not-found" }
  | { kind: "blocked" };

export async function deleteUserAction(
  input: UserIdInput,
): Promise<UserActionResult> {
  const currentUser = await requireAdminFresh();

  const validation = userIdSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Usuário inválido.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id } = validation.data;

  if (currentUser.id === id) {
    return {
      success: false,
      message: USER_SELF_ACTION_FORBIDDEN_MESSAGE,
      code: "FORBIDDEN",
    };
  }

  const database = getDb();

  try {
    const outcome = await database.transaction<DeleteOutcome>(
      async (transaction) => {
        const [user] = await transaction
          .select({ id: profiles.id })
          .from(profiles)
          .where(eq(profiles.id, id))
          .for("update");

        if (!user) {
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
        message: "Usuário não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "blocked") {
      return {
        success: false,
        message: USER_DELETE_BLOCKED_MESSAGE,
        code: "BLOCKED",
      };
    }

    revalidateUserPaths();

    return {
      success: true,
      message: "Usuário excluído com sucesso.",
    };
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      return {
        success: false,
        message: USER_DELETE_BLOCKED_MESSAGE,
        code: "BLOCKED",
      };
    }

    return {
      success: false,
      message: "Não foi possível excluir o usuário. Tente novamente.",
    };
  }
}
