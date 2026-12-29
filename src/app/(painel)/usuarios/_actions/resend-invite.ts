"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  userIdSchema,
  type UserActionResult,
  type UserIdInput,
} from "../schema";
import { USER_INVITE_NOT_CONFIGURED_MESSAGE } from "./shared";

export async function resendUserInviteAction(
  input: UserIdInput,
): Promise<UserActionResult> {
  await requireAdminFresh();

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
  const database = getDb();

  try {
    const [user] = await database
      .select({
        id: profiles.id,
        status: profiles.status,
      })
      .from(profiles)
      .where(eq(profiles.id, id))
      .limit(1);

    if (!user) {
      return {
        success: false,
        message: "Usuário não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (user.status !== "CONVITE_PENDENTE") {
      return {
        success: false,
        message:
          "Apenas usuários com convite pendente podem receber reenvio de convite.",
        code: "INVALID_STATUS",
      };
    }

    return {
      success: false,
      message: USER_INVITE_NOT_CONFIGURED_MESSAGE,
      code: "INVITE_FAILED",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível reenviar o convite. Tente novamente.",
      code: "INVITE_FAILED",
    };
  }
}
