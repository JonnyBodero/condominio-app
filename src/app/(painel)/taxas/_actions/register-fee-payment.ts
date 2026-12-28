"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { fees } from "@/db/schema";
import { getTodayDateInSaoPaulo } from "@/lib/date";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  feePaymentSchema,
  parseCurrencyToCents,
  parseDateOnly,
  type FeeActionResult,
  type FeePaymentInput,
} from "../schema";
import {
  FEE_CONFLICT_MESSAGE,
  revalidateFeePaths,
} from "./shared";

type PaymentOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "already-paid" }
  | { kind: "canceled" }
  | { kind: "amount-mismatch" };

export async function registerFeePaymentAction(
  input: FeePaymentInput,
): Promise<FeeActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = feePaymentSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const paidAmountCents = parseCurrencyToCents(validation.data.paidAmount);
  const paidAt = parseDateOnly(validation.data.paidAt);

  if (paidAmountCents === null || paidAmountCents <= 0) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: { paidAmount: ["Informe um valor válido em reais."] },
    };
  }

  if (paidAt === null) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: { paidAt: ["Informe uma data de pagamento válida."] },
    };
  }

  const today = getTodayDateInSaoPaulo(new Date());

  if (paidAt.getTime() > today.getTime()) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: {
        paidAt: ["A data do pagamento não pode ser futura."],
      },
    };
  }

  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<PaymentOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: fees.id,
            status: fees.status,
            amount: fees.amount,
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
          return { kind: "already-paid" };
        }

        if (current.status === "CANCELADA") {
          return { kind: "canceled" };
        }

        const feeAmountCents = Math.round(Number(current.amount) * 100);

        if (feeAmountCents !== paidAmountCents) {
          return { kind: "amount-mismatch" };
        }

        const [updated] = await transaction
          .update(fees)
          .set({
            status: "PAGA",
            paidAt,
            paidAmount: current.amount,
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

    if (outcome.kind === "already-paid") {
      return {
        success: false,
        message: "Esta taxa já está paga.",
        code: "INVALID_STATUS",
      };
    }

    if (outcome.kind === "canceled") {
      return {
        success: false,
        message: "Taxa cancelada não pode receber pagamento.",
        code: "INVALID_STATUS",
      };
    }

    if (outcome.kind === "amount-mismatch") {
      return {
        success: false,
        message: "O valor pago deve ser igual ao valor da taxa.",
        code: "VALIDATION",
        errors: {
          paidAmount: ["O valor pago deve ser igual ao valor da taxa."],
        },
      };
    }

    revalidateFeePaths(id);

    return {
      success: true,
      message: "Pagamento registrado com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível registrar o pagamento. Tente novamente.",
    };
  }
}
