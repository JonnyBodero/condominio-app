"use server";

import { and, eq, ne } from "drizzle-orm";

import { getDb } from "@/db";
import { fees, units } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  feeBatchCreateSchema,
  formatCentsToDecimal,
  parseCurrencyToCents,
  parseDateOnly,
  type FeeActionResult,
  type FeeBatchCreateInput,
  type FeeBatchSummary,
} from "../schema";
import {
  FEE_BATCH_CONFLICT_MESSAGE,
  revalidateFeePaths,
} from "./shared";

export async function createBatchFeesAction(
  input: FeeBatchCreateInput,
): Promise<FeeActionResult<FeeBatchSummary>> {
  const user = await requireAdminFresh();

  const validation = feeBatchCreateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const data = validation.data;
  const amountCents = parseCurrencyToCents(data.amount);
  const dueDate = parseDateOnly(data.dueDate);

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

  const competence = data.competence.trim();
  const amount = formatCentsToDecimal(amountCents);
  const database = getDb();

  try {
    const summary = await database.transaction<FeeBatchSummary>(
      async (transaction) => {
        const [unitRows, takenRows] = await Promise.all([
          transaction
            .select({
              id: units.id,
              status: units.status,
            })
            .from(units),
          transaction
            .selectDistinct({ unitId: fees.unitId })
            .from(fees)
            .where(
              and(
                eq(fees.competence, competence),
                ne(fees.status, "CANCELADA"),
              ),
            ),
        ]);

        const takenUnitIds = new Set(takenRows.map((row) => row.unitId));
        const eligibleUnitIds: string[] = [];
        let ignoredCount = 0;
        let inactiveCount = 0;

        for (const unit of unitRows) {
          if (unit.status !== "ATIVA") {
            inactiveCount += 1;
            continue;
          }

          if (takenUnitIds.has(unit.id)) {
            ignoredCount += 1;
            continue;
          }

          eligibleUnitIds.push(unit.id);
        }

        if (eligibleUnitIds.length > 0) {
          await transaction.insert(fees).values(
            eligibleUnitIds.map((unitId) => ({
              unitId,
              competence,
              amount,
              dueDate,
              status: "PENDENTE" as const,
              notes: null,
              createdById: user.id,
            })),
          );
        }

        return {
          createdCount: eligibleUnitIds.length,
          ignoredCount,
          inactiveCount,
          competence,
          amount: amountCents / 100,
          dueDate: data.dueDate.trim(),
        };
      },
    );

    if (summary.createdCount === 0) {
      return {
        success: true,
        message:
          "Nenhuma unidade ativa elegível para esta competência. Nenhuma taxa foi criada.",
        data: summary,
      };
    }

    revalidateFeePaths();

    return {
      success: true,
      message: `Taxas geradas: ${summary.createdCount}. Ignoradas por já possuírem taxa não cancelada: ${summary.ignoredCount}. Unidades inativas não elegíveis: ${summary.inactiveCount}.`,
      data: summary,
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        message: FEE_BATCH_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    return {
      success: false,
      message: "Não foi possível gerar as taxas em lote. Tente novamente.",
    };
  }
}
