"use server";

import { and, eq, ne } from "drizzle-orm";

import { getDb } from "@/db";
import { fees, units } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  compareFeeUnitLabels,
  feeBatchFormSchema,
  parseCurrencyToCents,
  parseDateOnly,
  type FeeActionResult,
  type FeeBatchFormInput,
  type FeeBatchPreview,
  type FeeUnitOption,
} from "../schema";

export async function previewBatchFeesAction(
  input: FeeBatchFormInput,
): Promise<FeeActionResult<FeeBatchPreview>> {
  await requireAdminFresh();

  const validation = feeBatchFormSchema.safeParse(input);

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
  const database = getDb();

  try {
    const [unitRows, takenRows] = await Promise.all([
      database
        .select({
          id: units.id,
          block: units.block,
          identification: units.identification,
          status: units.status,
        })
        .from(units),
      database
        .selectDistinct({ unitId: fees.unitId })
        .from(fees)
        .where(
          and(eq(fees.competence, competence), ne(fees.status, "CANCELADA")),
        ),
    ]);

    const takenUnitIds = new Set(takenRows.map((row) => row.unitId));
    const eligibleUnits: FeeUnitOption[] = [];
    const ignoredUnits: FeeUnitOption[] = [];
    const inactiveUnits: FeeUnitOption[] = [];

    const sortedUnits = [...unitRows].sort(compareFeeUnitLabels);

    for (const unit of sortedUnits) {
      const option: FeeUnitOption = {
        id: unit.id,
        block: unit.block,
        identification: unit.identification,
        status: unit.status,
      };

      if (unit.status !== "ATIVA") {
        inactiveUnits.push(option);
      } else if (takenUnitIds.has(unit.id)) {
        ignoredUnits.push(option);
      } else {
        eligibleUnits.push(option);
      }
    }

    return {
      success: true,
      message: "Prévia gerada com sucesso.",
      data: {
        competence,
        amount: amountCents / 100,
        dueDate: data.dueDate.trim(),
        eligibleUnits,
        ignoredUnits,
        inactiveUnits,
      },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível gerar a prévia do lote. Tente novamente.",
    };
  }
}
