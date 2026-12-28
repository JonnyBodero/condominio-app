"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentIdSchema,
  type ResidentActionResult,
  type ResidentIdInput,
} from "../schema";
import {
  getResidentInviteErrorMessage,
  isEmailAlreadyRegisteredError,
  RESIDENT_INVITE_FAILED_MESSAGE,
} from "./shared";

export async function resendInviteAction(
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
    const [resident] = await database
      .select({
        id: profiles.id,
        name: profiles.name,
        email: profiles.email,
        status: profiles.status,
      })
      .from(profiles)
      .where(
        and(eq(profiles.id, id), eq(profiles.role, "MORADOR")),
      )
      .limit(1);

    if (!resident) {
      return {
        success: false,
        message: "Morador não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (resident.status !== "CONVITE_PENDENTE") {
      return {
        success: false,
        message:
          "Apenas moradores com convite pendente podem receber reenvio de convite.",
        code: "INVALID_STATUS",
      };
    }

    const supabaseAdmin = createAdminClient();
    const { error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(resident.email, {
        data: { name: resident.name },
      });

    if (inviteError) {
      if (!isEmailAlreadyRegisteredError(inviteError)) {
        return {
          success: false,
          message: getResidentInviteErrorMessage(inviteError),
          code: "INVITE_FAILED",
        };
      }

      // Usuário já existe no Auth sem confirmação: envia um novo link de
      // definição de senha, invalidando o fluxo anterior.
      const { error: recoveryError } =
        await supabaseAdmin.auth.resetPasswordForEmail(resident.email);

      if (recoveryError) {
        return {
          success: false,
          message: getResidentInviteErrorMessage(recoveryError),
          code: "INVITE_FAILED",
        };
      }
    }

    revalidatePath("/moradores");

    return {
      success: true,
      message: "Convite reenviado com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: RESIDENT_INVITE_FAILED_MESSAGE,
      code: "INVITE_FAILED",
    };
  }
}
