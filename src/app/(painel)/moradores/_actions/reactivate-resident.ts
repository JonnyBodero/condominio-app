"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentStatusActionSchema,
  type ResidentActionResult,
  type ResidentStatusActionInput,
} from "../schema";
import {
  revalidateResidentPaths,
  RESIDENT_CONFLICT_MESSAGE,
} from "./shared";

type StatusOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "invalid-status"; currentStatus: string };

export async function reactivateResidentAction(
  input: ResidentStatusActionInput,
): Promise<ResidentActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = residentStatusActionSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os dados informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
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
          .where(
            and(eq(profiles.id, id), eq(profiles.role, "MORADOR")),
          )
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        if (current.status !== "INATIVO") {
          return {
            kind: "invalid-status",
            currentStatus: current.status,
          };
        }

        const [updated] = await transaction
          .update(profiles)
          .set({ status: "ATIVO" })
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
        message: "Morador não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "conflict") {
      return {
        success: false,
        message: RESIDENT_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "invalid-status") {
      return {
        success: false,
        message:
          outcome.currentStatus === "CONVITE_PENDENTE"
            ? "Morador com convite pendente não pode ser reativado. Reenvie o convite."
            : "Este morador já está ativo.",
        code: "INVALID_STATUS",
      };
    }

    // Remove o bloqueio anterior no provedor de autenticação.
    try {
      const supabaseAdmin = createAdminClient();
      await supabaseAdmin.auth.admin.updateUserById(id, {
        ban_duration: "none",
      });
    } catch {
      // O status ATIVO no perfil já devolve o acesso na aplicação.
    }

    revalidateResidentPaths();
    revalidatePath("/", "layout");

    return {
      success: true,
      message: "Morador reativado com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível reativar o morador. Tente novamente.",
    };
  }
}
