"use server";

import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentIdSchema,
  type ResidentActionResult,
  type ResidentIdInput,
} from "../schema";
import { RESIDENT_INVITE_NOT_CONFIGURED_MESSAGE } from "./shared";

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

    return {
      success: false,
      message: RESIDENT_INVITE_NOT_CONFIGURED_MESSAGE,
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
