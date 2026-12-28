"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  userRoleUpdateSchema,
  type UserActionResult,
  type UserRoleUpdateInput,
} from "../schema";
import {
  revalidateUserPaths,
  USER_CONFLICT_MESSAGE,
  USER_SELF_ACTION_FORBIDDEN_MESSAGE,
} from "./shared";

type UpdateRoleOutcome =
  | { kind: "ok"; updatedAt: string; changed: boolean }
  | { kind: "not-found" }
  | { kind: "conflict" };

export async function updateUserRoleAction(
  input: UserRoleUpdateInput,
): Promise<UserActionResult<{ updatedAt: string }>> {
  const currentUser = await requireAdminFresh();

  const validation = userRoleUpdateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, role, expectedUpdatedAt } = validation.data;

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
    const outcome = await database.transaction<UpdateRoleOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: profiles.id,
            role: profiles.role,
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

        if (current.role === role) {
          return {
            kind: "ok",
            updatedAt: current.updatedAt.toISOString(),
            changed: false,
          };
        }

        const [updated] = await transaction
          .update(profiles)
          .set({ role })
          .where(eq(profiles.id, id))
          .returning({ updatedAt: profiles.updatedAt });

        return {
          kind: "ok",
          updatedAt: updated.updatedAt.toISOString(),
          changed: true,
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

    if (outcome.changed) {
      revalidateUserPaths();
    }

    return {
      success: true,
      message: outcome.changed
        ? "Papel do usuário atualizado com sucesso."
        : "O usuário já possui este papel.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar o papel do usuário. Tente novamente.",
    };
  }
}
