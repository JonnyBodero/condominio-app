"use server";

import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  residentUpdateSchema,
  type ResidentActionResult,
  type ResidentUpdateInput,
} from "../schema";
import {
  normalizePhone,
  revalidateResidentPaths,
  RESIDENT_CONFLICT_MESSAGE,
} from "./shared";

type UpdateOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" };

export async function updateResidentAction(
  input: ResidentUpdateInput,
): Promise<ResidentActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = residentUpdateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const name = validation.data.name.trim();
  const phone = normalizePhone(validation.data.phone);
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<UpdateOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({ id: profiles.id, updatedAt: profiles.updatedAt })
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

        const [updated] = await transaction
          .update(profiles)
          .set({ name, phone })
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

    revalidateResidentPaths();

    return {
      success: true,
      message: "Dados do morador atualizados com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar o morador. Tente novamente.",
    };
  }
}
