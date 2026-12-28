"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { getAuthEmailErrorMessage, isEmailAlreadyRegisteredError } from "@/lib/auth-errors";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  userIdSchema,
  type UserActionResult,
  type UserIdInput,
} from "../schema";
import { revalidateUserPaths } from "./shared";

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
        name: profiles.name,
        email: profiles.email,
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

    const supabaseAdmin = createAdminClient();
    const { error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(user.email, {
        data: { name: user.name },
      });

    if (inviteError) {
      if (!isEmailAlreadyRegisteredError(inviteError)) {
        return {
          success: false,
          message: getAuthEmailErrorMessage(inviteError),
          code: "INVITE_FAILED",
        };
      }

      const { error: recoveryError } =
        await supabaseAdmin.auth.resetPasswordForEmail(user.email);

      if (recoveryError) {
        return {
          success: false,
          message: getAuthEmailErrorMessage(recoveryError),
          code: "INVITE_FAILED",
        };
      }
    }

    revalidateUserPaths();

    return {
      success: true,
      message: "Convite reenviado com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível reenviar o convite. Tente novamente.",
      code: "INVITE_FAILED",
    };
  }
}
