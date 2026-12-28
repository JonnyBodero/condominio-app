import "server-only";
import { and, count, eq, inArray, lt, sql, type SQL } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { fees } from "@/db/schema";
import { getTodayDateInSaoPaulo } from "@/lib/date";
import { requireAdmin, requireResident } from "@/lib/session";

import { findActiveResidentUnitIds } from "./get-resident-units";

export type FeesSummary = {
  count: number;
  total: number;
};

/**
 * Soma e conta taxas com status PENDENTE (portanto, exclui PAGA e CANCELADA),
 * aplicando uma condição adicional opcional (ex.: vencimento anterior a hoje).
 */
async function queryPendingFees(
  extraCondition?: SQL | undefined,
): Promise<FeesSummary> {
  const database = getDb();

  const [row] = await database
    .select({
      total: count(),
      amount: sql<string>`coalesce(sum(${fees.amount}), 0)`,
    })
    .from(fees)
    .where(and(eq(fees.status, "PENDENTE"), extraCondition));

  return {
    count: Number(row?.total ?? 0),
    total: Number(row?.amount ?? 0),
  };
}

/** Taxas pendentes de todo o condomínio (inclui vencidas, exclui canceladas). */
export async function getPendingFeesSummary(): Promise<FeesSummary> {
  await requireAdmin();
  return queryPendingFees();
}

/** Taxas pendentes com vencimento anterior à data atual em São Paulo. */
export async function getOverdueFeesSummary(): Promise<FeesSummary> {
  await requireAdmin();
  await connection();
  return queryPendingFees(lt(fees.dueDate, getTodayDateInSaoPaulo(new Date())));
}

/** Taxas pendentes das unidades ativas vinculadas ao MORADOR autenticado. */
export async function getResidentPendingFeesSummary(): Promise<FeesSummary> {
  const user = await requireResident();
  const unitIds = await findActiveResidentUnitIds(user.id);

  if (unitIds.length === 0) {
    return { count: 0, total: 0 };
  }

  return queryPendingFees(inArray(fees.unitId, unitIds));
}

/** Taxas vencidas das unidades ativas vinculadas ao MORADOR autenticado. */
export async function getResidentOverdueFeesSummary(): Promise<FeesSummary> {
  const user = await requireResident();
  await connection();
  const unitIds = await findActiveResidentUnitIds(user.id);

  if (unitIds.length === 0) {
    return { count: 0, total: 0 };
  }

  return queryPendingFees(
    and(
      inArray(fees.unitId, unitIds),
      lt(fees.dueDate, getTodayDateInSaoPaulo(new Date())),
    ),
  );
}
