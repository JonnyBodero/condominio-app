import "server-only";
import {
  and,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  or,
  type SQL,
} from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { fees, profiles, residentUnits, units } from "@/db/schema";
import { getTodayDateInSaoPaulo } from "@/lib/date";
import {
  requireAdmin,
  requireAdminOrResident,
  requireResident,
} from "@/lib/session";

import {
  compareFeeUnitLabels,
  getFeeSituation,
  type AdminFeeFilters,
  type AdminFeesResult,
  type AdminFeeTotals,
  type FeeDetail,
  type FeeListItem,
  type FeeSituationFilter,
  type FeeUnitOption,
  type ResidentFeeFilters,
  type ResidentFeesResult,
  type ResidentFeeTotals,
} from "../schema";

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function statusFilterCondition(
  status: FeeSituationFilter,
  today: Date,
): SQL | undefined {
  switch (status) {
    case "all":
      return undefined;
    case "PENDENTE":
      return and(eq(fees.status, "PENDENTE"), gte(fees.dueDate, today));
    case "VENCIDA":
      return and(eq(fees.status, "PENDENTE"), lt(fees.dueDate, today));
    case "PAGA":
      return eq(fees.status, "PAGA");
    case "CANCELADA":
      return eq(fees.status, "CANCELADA");
  }
}

const feeListSelection = {
  id: fees.id,
  unitId: fees.unitId,
  unitBlock: units.block,
  unitIdentification: units.identification,
  unitStatus: units.status,
  competence: fees.competence,
  amount: fees.amount,
  dueDate: fees.dueDate,
  status: fees.status,
  paidAt: fees.paidAt,
  paidAmount: fees.paidAmount,
  cancelReason: fees.cancelReason,
  notes: fees.notes,
  createdAt: fees.createdAt,
  updatedAt: fees.updatedAt,
};

type FeeRow = {
  id: string;
  unitId: string;
  unitBlock: string | null;
  unitIdentification: string;
  unitStatus: "ATIVA" | "INATIVA";
  competence: string;
  amount: string;
  dueDate: Date;
  status: "PENDENTE" | "PAGA" | "CANCELADA";
  paidAt: Date | null;
  paidAmount: string | null;
  cancelReason: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function mapFeeRow(
  row: FeeRow,
  today: Date,
  options: { hideInternal?: boolean } = {},
): FeeListItem {
  return {
    id: row.id,
    unitId: row.unitId,
    unitBlock: row.unitBlock,
    unitIdentification: row.unitIdentification,
    unitStatus: row.unitStatus,
    competence: row.competence,
    amount: Number(row.amount),
    dueDate: row.dueDate.toISOString(),
    status: row.status,
    situation: getFeeSituation(row.status, row.dueDate, today),
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    paidAmount: row.paidAmount !== null ? Number(row.paidAmount) : null,
    cancelReason: options.hideInternal ? null : row.cancelReason,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function sortFees(items: FeeListItem[]): FeeListItem[] {
  return [...items].sort((first, second) => {
    const competenceComparison = second.competence.localeCompare(
      first.competence,
    );

    if (competenceComparison !== 0) {
      return competenceComparison;
    }

    return compareFeeUnitLabels(
      { block: first.unitBlock, identification: first.unitIdentification },
      { block: second.unitBlock, identification: second.unitIdentification },
    );
  });
}

function computeAdminTotals(items: FeeListItem[]): AdminFeeTotals {
  let forecastCents = 0;
  let receivedCents = 0;
  let pendingCents = 0;
  let overdueCents = 0;

  for (const fee of items) {
    // Taxas canceladas não entram em nenhum total financeiro.
    if (fee.status === "CANCELADA") {
      continue;
    }

    const amountCents = Math.round(fee.amount * 100);
    forecastCents += amountCents;

    if (fee.status === "PAGA") {
      receivedCents += Math.round((fee.paidAmount ?? fee.amount) * 100);
    }

    if (fee.status === "PENDENTE") {
      pendingCents += amountCents;

      if (fee.situation === "VENCIDA") {
        overdueCents += amountCents;
      }
    }
  }

  return {
    forecast: forecastCents / 100,
    received: receivedCents / 100,
    pending: pendingCents / 100,
    overdue: overdueCents / 100,
  };
}

function computeResidentTotals(items: FeeListItem[]): ResidentFeeTotals {
  let pendingCents = 0;
  let overdueCents = 0;
  let paidCents = 0;

  for (const fee of items) {
    if (fee.status === "CANCELADA") {
      continue;
    }

    if (fee.status === "PAGA") {
      paidCents += Math.round((fee.paidAmount ?? fee.amount) * 100);
    }

    if (fee.status === "PENDENTE") {
      const amountCents = Math.round(fee.amount * 100);
      pendingCents += amountCents;

      if (fee.situation === "VENCIDA") {
        overdueCents += amountCents;
      }
    }
  }

  return {
    pending: pendingCents / 100,
    overdue: overdueCents / 100,
    paid: paidCents / 100,
  };
}

/** Todas as unidades do condomínio, para filtro e criação administrativa. */
export async function getAdminFeeUnitOptions(): Promise<FeeUnitOption[]> {
  await requireAdmin();
  const database = getDb();
  const rows = await database
    .select({
      id: units.id,
      block: units.block,
      identification: units.identification,
      status: units.status,
    })
    .from(units);

  return [...rows].sort(compareFeeUnitLabels);
}

/** Competências já utilizadas por taxas, da mais recente para a mais antiga. */
export async function getAdminFeeCompetenceOptions(): Promise<string[]> {
  await requireAdmin();
  const database = getDb();
  const rows = await database
    .selectDistinct({ competence: fees.competence })
    .from(fees)
    .orderBy(desc(fees.competence));

  return rows.map((row) => row.competence);
}

/** Unidades vinculadas ao MORADOR autenticado (para filtro). */
export async function getResidentFeeUnitOptions(): Promise<FeeUnitOption[]> {
  const user = await requireResident();
  const database = getDb();
  const rows = await database
    .selectDistinct({
      id: units.id,
      block: units.block,
      identification: units.identification,
      status: units.status,
    })
    .from(residentUnits)
    .innerJoin(units, eq(residentUnits.unitId, units.id))
    .where(eq(residentUnits.residentId, user.id));

  return [...rows].sort(compareFeeUnitLabels);
}

async function findResidentLinkedUnitIds(residentId: string): Promise<string[]> {
  const database = getDb();
  const rows = await database
    .selectDistinct({ unitId: residentUnits.unitId })
    .from(residentUnits)
    .where(eq(residentUnits.residentId, residentId));

  return rows.map((row) => row.unitId);
}

/** Lista administrativa de taxas com filtros, situação derivada e totais. */
export async function getAdminFees(
  filters: AdminFeeFilters,
): Promise<AdminFeesResult> {
  await requireAdmin();
  await connection();
  const database = getDb();
  const today = getTodayDateInSaoPaulo(new Date());
  const conditions: SQL[] = [];
  const statusCondition = statusFilterCondition(filters.status, today);

  if (statusCondition) {
    conditions.push(statusCondition);
  }

  if (filters.competence) {
    conditions.push(eq(fees.competence, filters.competence));
  }

  if (filters.unitId) {
    conditions.push(eq(fees.unitId, filters.unitId));
  }

  if (filters.q) {
    const pattern = `%${escapeLikePattern(filters.q)}%`;
    const searchCondition = or(
      ilike(units.block, pattern),
      ilike(units.identification, pattern),
      ilike(fees.competence, pattern),
      ilike(fees.notes, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const rows = await database
    .select(feeListSelection)
    .from(fees)
    .innerJoin(units, eq(fees.unitId, units.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const items = sortFees(rows.map((row) => mapFeeRow(row, today)));

  return {
    fees: items,
    totals: computeAdminTotals(items),
  };
}

/**
 * Lista as taxas das unidades vinculadas ao MORADOR autenticado. Unidades
 * removidas do vínculo deixam de ser consultadas; taxas de outras unidades
 * nunca são retornadas.
 */
export async function getResidentFees(
  filters: ResidentFeeFilters,
): Promise<ResidentFeesResult> {
  const user = await requireResident();
  await connection();
  const linkedUnitIds = await findResidentLinkedUnitIds(user.id);

  if (linkedUnitIds.length === 0) {
    return {
      fees: [],
      totals: { pending: 0, overdue: 0, paid: 0 },
    };
  }

  const database = getDb();
  const today = getTodayDateInSaoPaulo(new Date());
  const conditions: SQL[] = [inArray(fees.unitId, linkedUnitIds)];
  const statusCondition = statusFilterCondition(filters.status, today);

  if (statusCondition) {
    conditions.push(statusCondition);
  }

  if (filters.unitId) {
    if (!linkedUnitIds.includes(filters.unitId)) {
      return {
        fees: [],
        totals: { pending: 0, overdue: 0, paid: 0 },
      };
    }

    conditions.push(eq(fees.unitId, filters.unitId));
  }

  const rows = await database
    .select(feeListSelection)
    .from(fees)
    .innerJoin(units, eq(fees.unitId, units.id))
    .where(and(...conditions));

  const items = sortFees(
    rows.map((row) => mapFeeRow(row, today, { hideInternal: true })),
  );

  return {
    fees: items,
    totals: computeResidentTotals(items),
  };
}

/**
 * Detalhe de uma taxa. O MORADOR só recebe taxas de unidades vinculadas a ele;
 * caso contrário retorna `null` sem revelar a existência do registro.
 */
export async function getFeeDetail(id: string): Promise<FeeDetail | null> {
  const user = await requireAdminOrResident();
  await connection();
  const database = getDb();
  const today = getTodayDateInSaoPaulo(new Date());

  const [row] = await database
    .select({
      ...feeListSelection,
      createdByName: profiles.name,
    })
    .from(fees)
    .innerJoin(units, eq(fees.unitId, units.id))
    .leftJoin(profiles, eq(fees.createdById, profiles.id))
    .where(eq(fees.id, id))
    .limit(1);

  if (!row) {
    return null;
  }

  if (user.role === "MORADOR") {
    const [link] = await database
      .select({ id: residentUnits.id })
      .from(residentUnits)
      .where(
        and(
          eq(residentUnits.residentId, user.id),
          eq(residentUnits.unitId, row.unitId),
        ),
      )
      .limit(1);

    if (!link) {
      return null;
    }
  }

  const isResident = user.role === "MORADOR";

  return {
    ...mapFeeRow(row, today, { hideInternal: isResident }),
    createdByName: isResident ? null : (row.createdByName ?? null),
  };
}
