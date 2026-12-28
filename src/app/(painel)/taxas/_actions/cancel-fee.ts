"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { fees } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  feeCancelSchema,
  type FeeActionResult,
  type FeeCancelInput,
} from "../schema";
import {
  FEE_PAID_BLOCK_MESSAGE,
  normalizeCancelReason,
  revalidateFeePaths,
} from "./shared";

type CancelOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "paid" }
  | { kind: "already-canceled" };

export async function cancelFeeAction(
  input: FeeCancelInput,
): Promise<FeeActionResult<{ updatedAt: string }>> {
  await requireAdminFresh();

  const validation = feeCancelSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const cancelReason = normalizeCancelReason(validation.data.cancelReason);
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<CancelOutcome>(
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
          return { kind: "already-canceled" };
        }

        if (current.status === "PAGA") {
          return { kind: "paid" };
        }

        const [updated] = await transaction
          .update(fees)
          .set({
            status: "CANCELADA",
            cancelReason,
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
        message:
          "Esta taxa foi alterada por outra pessoa. Recarregue a página e tente novamente.",
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "already-canceled") {
      return {
        success: false,
        message: "Esta taxa já está cancelada.",
        code: "INVALID_STATUS",
      };
    }

    if (outcome.kind === "paid") {
      return {
        success: false,
        message: FEE_PAID_BLOCK_MESSAGE,
        code: "BLOCKED",
      };
    }

    revalidateFeePaths(id);

    return {
      success: true,
      message: "Taxa cancelada com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível cancelar a taxa. Tente novamente.",
    };
  }
}
