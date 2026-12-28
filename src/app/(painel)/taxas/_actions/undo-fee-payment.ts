"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { fees } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  feeStatusActionSchema,
  type FeeActionResult,
  type FeeStatusActionInput,
} from "../schema";
import {
  FEE_CONFLICT_MESSAGE,
  revalidateFeePaths,
} from "./shared";

type UndoOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "not-paid" }
  | { kind: "canceled" };

export async function undoFeePaymentAction(
  input: FeeStatusActionInput,
): Promise<FeeActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = feeStatusActionSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<UndoOutcome>(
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

        if (current.status === "CANCELADA") {
          return { kind: "canceled" };
        }

        if (current.status !== "PAGA") {
          return { kind: "not-paid" };
        }

        const [updated] = await transaction
          .update(fees)
          .set({
            status: "PENDENTE",
            paidAt: null,
            paidAmount: null,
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

    if (outcome.kind === "canceled") {
      return {
        success: false,
        message: "Taxa cancelada não pode ter o pagamento desfeito.",
        code: "INVALID_STATUS",
      };
    }

    if (outcome.kind === "not-paid") {
      return {
        success: false,
        message: "Somente taxas pagas podem ter o pagamento desfeito.",
        code: "INVALID_STATUS",
      };
    }

    revalidateFeePaths(id);

    return {
      success: true,
      message: "Pagamento desfeito. A taxa voltou para Pendente.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível desfazer o pagamento. Tente novamente.",
    };
  }
}
