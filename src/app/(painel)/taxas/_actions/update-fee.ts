"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { fees } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  feeUpdateSchema,
  formatCentsToDecimal,
  parseCurrencyToCents,
  parseDateOnly,
  type FeeActionResult,
  type FeeUpdateInput,
} from "../schema";
import {
  FEE_CONFLICT_MESSAGE,
  FEE_PAID_BLOCK_MESSAGE,
  normalizeFeeNotes,
  revalidateFeePaths,
} from "./shared";

type UpdateOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "paid" }
  | { kind: "canceled" };

export async function updateFeeAction(
  input: FeeUpdateInput,
): Promise<FeeActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = feeUpdateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const amountCents = parseCurrencyToCents(validation.data.amount);
  const dueDate = parseDateOnly(validation.data.dueDate);

  if (amountCents === null || amountCents <= 0) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: { amount: ["Informe um valor válido em reais."] },
    };
  }

  if (dueDate === null) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: { dueDate: ["Informe um vencimento válido."] },
    };
  }

  const notes = normalizeFeeNotes(validation.data.notes);
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<UpdateOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: fees.id,
            status: fees.status,
            updatedAt: fees.updatedAt,
          })
          .from(fees)
          .where(eq(fees.id, id))
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        if (current.status === "PAGA") {
          return { kind: "paid" };
        }

        if (current.status === "CANCELADA") {
          return { kind: "canceled" };
        }

        const [updated] = await transaction
          .update(fees)
          .set({
            amount: formatCentsToDecimal(amountCents),
            dueDate,
            notes,
          })
          .where(eq(fees.id, id))
          .returning({ updatedAt: fees.updatedAt });

        return {
          kind: "ok",
          updatedAt: updated.updatedAt.toISOString(),
        };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Taxa não encontrada. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "conflict") {
      return {
        success: false,
        message: FEE_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "paid") {
      return {
        success: false,
        message: FEE_PAID_BLOCK_MESSAGE,
        code: "BLOCKED",
      };
    }

    if (outcome.kind === "canceled") {
      return {
        success: false,
        message: "Taxa cancelada não pode ser editada.",
        code: "INVALID_STATUS",
      };
    }

    revalidateFeePaths(id);

    return {
      success: true,
      message: "Taxa atualizada com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar a taxa. Tente novamente.",
    };
  }
}
