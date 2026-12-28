"use server";

import { and, eq, ne } from "drizzle-orm";

import { getDb } from "@/db";
import { fees, units } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  feeCreateSchema,
  formatCentsToDecimal,
  parseCurrencyToCents,
  parseDateOnly,
  type FeeActionResult,
  type FeeCreateInput,
} from "../schema";
import {
  FEE_DUPLICATE_MESSAGE,
  normalizeFeeNotes,
  revalidateFeePaths,
} from "./shared";

export async function createFeeAction(
  input: FeeCreateInput,
): Promise<FeeActionResult<{ id: string }>> {
  const user = await requireAdminFresh();

  const validation = feeCreateSchema.safeParse(input);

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
  const notes = normalizeFeeNotes(data.notes);
  const database = getDb();

  try {
    const [unit] = await database
      .select({ id: units.id, status: units.status })
      .from(units)
      .where(eq(units.id, data.unitId))
      .limit(1);

    if (!unit) {
      return {
        success: false,
        message: "Unidade não encontrada. Recarregue a página.",
        code: "NOT_FOUND",
        errors: { unitId: ["Selecione uma unidade válida."] },
      };
    }

    if (unit.status !== "ATIVA") {
      return {
        success: false,
        message: "Somente unidades ativas podem receber novas taxas.",
        code: "VALIDATION",
        errors: {
          unitId: ["Somente unidades ativas podem receber novas taxas."],
        },
      };
    }

    const [duplicate] = await database
      .select({ id: fees.id })
      .from(fees)
      .where(
        and(
          eq(fees.unitId, data.unitId),
          eq(fees.competence, competence),
          ne(fees.status, "CANCELADA"),
        ),
      )
      .limit(1);

    if (duplicate) {
      return {
        success: false,
        message: FEE_DUPLICATE_MESSAGE,
        code: "DUPLICATE",
        errors: { competence: [FEE_DUPLICATE_MESSAGE] },
      };
    }

    const [created] = await database
      .insert(fees)
      .values({
        unitId: data.unitId,
        competence,
        amount: formatCentsToDecimal(amountCents),
        dueDate,
        status: "PENDENTE",
        notes,
        createdById: user.id,
      })
      .returning({ id: fees.id });

    revalidateFeePaths(created.id);

    return {
      success: true,
      message: "Taxa criada com sucesso.",
      data: { id: created.id },
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        message: FEE_DUPLICATE_MESSAGE,
        code: "DUPLICATE",
        errors: { competence: [FEE_DUPLICATE_MESSAGE] },
      };
    }

    return {
      success: false,
      message: "Não foi possível criar a taxa. Tente novamente.",
    };
  }
}
