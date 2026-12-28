"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  userStatusActionSchema,
  type UserActionResult,
  type UserStatusActionInput,
} from "../schema";
import {
  revalidateUserPaths,
  USER_CONFLICT_MESSAGE,
  USER_SELF_ACTION_FORBIDDEN_MESSAGE,
} from "./shared";

type StatusOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "invalid-status" };

export async function inactivateUserAction(
  input: UserStatusActionInput,
): Promise<UserActionResult<{ updatedAt: string }>> {
  const currentUser = await requireAdminFresh();

  const validation = userStatusActionSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os dados informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;

  if (currentUser.id === id) {
    return {
      success: false,
      message: USER_SELF_ACTION_FORBIDDEN_MESSAGE,
      code: "FORBIDDEN",
    };
  }

  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<StatusOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: profiles.id,
            status: profiles.status,
            updatedAt: profiles.updatedAt,
          })
          .from(profiles)
          .where(eq(profiles.id, id))
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        if (current.status !== "ATIVO") {
          return { kind: "invalid-status" };
        }

        const [updated] = await transaction
          .update(profiles)
          .set({ status: "INATIVO" })
          .where(eq(profiles.id, id))
          .returning({ updatedAt: profiles.updatedAt });

        return {
          kind: "ok",
          updatedAt: updated.updatedAt.toISOString(),
        };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Usuário não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "conflict") {
      return {
        success: false,
        message: USER_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "invalid-status") {
      return {
        success: false,
        message: "Apenas usuários ativos podem ser inativados.",
        code: "INVALID_STATUS",
      };
    }

    try {
      const supabaseAdmin = createAdminClient();
      await supabaseAdmin.auth.admin.updateUserById(id, {
        ban_duration: "876000h",
      });
    } catch {
      // O status INATIVO no perfil já bloqueia o acesso na aplicação.
    }

    revalidateUserPaths();

    return {
      success: true,
      message: "Usuário inativado com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível inativar o usuário. Tente novamente.",
    };
  }
}
