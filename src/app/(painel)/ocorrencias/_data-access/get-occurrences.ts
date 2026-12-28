import "server-only";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import {
  occurrenceComments,
  occurrenceHistory,
  occurrences,
  profiles,
  residentUnits,
  units,
} from "@/db/schema";
import { requireAuth, requireResident, requireStaffOrAdmin } from "@/lib/session";

import type {
  AdminOccurrenceFilters,
  OccurrenceDetailData,
  OccurrenceListItem,
  OccurrenceUnitOption,
  ResidentOccurrenceFilters,
  ResidentOccurrenceUnitOptions,
} from "../schema";

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function compareUnitLabels(
  first: { block: string | null; identification: string },
  second: { block: string | null; identification: string },
): number {
  const blockComparison = (first.block ?? "").localeCompare(
    second.block ?? "",
    "pt-BR",
    { sensitivity: "base", numeric: true },
  );

  if (blockComparison !== 0) {
    return blockComparison;
  }

  return first.identification.localeCompare(second.identification, "pt-BR", {
    sensitivity: "base",
    numeric: true,
  });
}

const occurrenceListSelection = {
  id: occurrences.id,
  title: occurrences.title,
  category: occurrences.category,
  priority: occurrences.priority,
  status: occurrences.status,
  updatedAt: occurrences.updatedAt,
  unitBlock: units.block,
  unitIdentification: units.identification,
  authorName: profiles.name,
};

/** Unidades vinculadas ativas (para abertura) e unidades filtráveis do MORADOR. */
export async function getResidentOccurrenceUnitOptions(): Promise<ResidentOccurrenceUnitOptions> {
  const user = await requireResident();
  const database = getDb();

  const activeLinkedRows = await database
    .select({
      id: units.id,
      block: units.block,
      identification: units.identification,
      status: units.status,
    })
    .from(residentUnits)
    .innerJoin(units, eq(residentUnits.unitId, units.id))
    .where(
      and(
        eq(residentUnits.residentId, user.id),
        eq(units.status, "ATIVA"),
      ),
    );

  const occurrenceUnitRows = await database
    .select({
      id: units.id,
      block: units.block,
      identification: units.identification,
      status: units.status,
    })
    .from(occurrences)
    .innerJoin(units, eq(occurrences.unitId, units.id))
    .where(eq(occurrences.authorId, user.id));

  const activeUnitsMap = new Map<string, OccurrenceUnitOption>();
  const filterUnitsMap = new Map<string, OccurrenceUnitOption>();

  for (const unit of activeLinkedRows) {
    const option: OccurrenceUnitOption = {
      id: unit.id,
      block: unit.block,
      identification: unit.identification,
      status: unit.status,
    };

    activeUnitsMap.set(option.id, option);
    filterUnitsMap.set(option.id, option);
  }

  for (const unit of occurrenceUnitRows) {
    filterUnitsMap.set(unit.id, {
      id: unit.id,
      block: unit.block,
      identification: unit.identification,
      status: unit.status,
    });
  }

  return {
    activeUnits: [...activeUnitsMap.values()].sort(compareUnitLabels),
    filterUnits: [...filterUnitsMap.values()].sort(compareUnitLabels),
  };
}

/** Todas as unidades disponíveis para filtro e criação administrativa. */
export async function getAdminOccurrenceUnitOptions(): Promise<
  OccurrenceUnitOption[]
> {
  await requireStaffOrAdmin();
  const database = getDb();
  const rows = await database
    .select({
      id: units.id,
      block: units.block,
      identification: units.identification,
      status: units.status,
    })
    .from(units);

  return rows.sort(compareUnitLabels);
}

/** Lista apenas as ocorrências criadas pelo MORADOR autenticado. */
export async function getOccurrencesForResident(
  filters: ResidentOccurrenceFilters,
): Promise<OccurrenceListItem[]> {
  const user = await requireResident();
  const database = getDb();
  const conditions: SQL[] = [eq(occurrences.authorId, user.id)];

  if (filters.status !== "all") {
    conditions.push(eq(occurrences.status, filters.status));
  }

  if (filters.unitId) {
    conditions.push(eq(occurrences.unitId, filters.unitId));
  }

  const rows = await database
    .select(occurrenceListSelection)
    .from(occurrences)
    .leftJoin(units, eq(occurrences.unitId, units.id))
    .innerJoin(profiles, eq(occurrences.authorId, profiles.id))
    .where(and(...conditions))
    .orderBy(desc(occurrences.updatedAt), desc(occurrences.createdAt));

  return rows.map((row) => ({
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

/** Lista todas as ocorrências do condomínio com filtros administrativos. */
export async function getOccurrencesForAdmin(
  filters: AdminOccurrenceFilters,
): Promise<OccurrenceListItem[]> {
  await requireStaffOrAdmin();
  const database = getDb();
  const conditions: SQL[] = [];

  if (filters.status !== "all") {
    conditions.push(eq(occurrences.status, filters.status));
  }

  if (filters.category !== "all") {
    conditions.push(eq(occurrences.category, filters.category));
  }

  if (filters.priority !== "all") {
    conditions.push(eq(occurrences.priority, filters.priority));
  }

  if (filters.unitId) {
    conditions.push(eq(occurrences.unitId, filters.unitId));
  }

  if (filters.q) {
    const pattern = `%${escapeLikePattern(filters.q)}%`;
    const searchCondition = or(
      ilike(occurrences.title, pattern),
      ilike(profiles.name, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const rows = await database
    .select(occurrenceListSelection)
    .from(occurrences)
    .leftJoin(units, eq(occurrences.unitId, units.id))
    .innerJoin(profiles, eq(occurrences.authorId, profiles.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(occurrences.updatedAt), desc(occurrences.createdAt));

  return rows.map((row) => ({
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

/**
 * Detalhe da ocorrência com histórico e comentários. O MORADOR só recebe
 * ocorrências criadas por ele; caso contrário retorna `null` sem revelar dados.
 */
export async function getOccurrenceDetail(
  id: string,
): Promise<OccurrenceDetailData | null> {
  const user = await requireAuth();
  const database = getDb();
  const conditions: SQL[] = [eq(occurrences.id, id)];

  if (user.role === "MORADOR") {
    conditions.push(eq(occurrences.authorId, user.id));
  }

  const [row] = await database
    .select({
      id: occurrences.id,
      title: occurrences.title,
      description: occurrences.description,
      category: occurrences.category,
      priority: occurrences.priority,
      status: occurrences.status,
      unitId: occurrences.unitId,
      unitBlock: units.block,
      unitIdentification: units.identification,
      unitStatus: units.status,
      authorId: occurrences.authorId,
      authorName: profiles.name,
      authorRole: profiles.role,
      createdAt: occurrences.createdAt,
      updatedAt: occurrences.updatedAt,
    })
    .from(occurrences)
    .leftJoin(units, eq(occurrences.unitId, units.id))
    .innerJoin(profiles, eq(occurrences.authorId, profiles.id))
    .where(and(...conditions))
    .limit(1);

  if (!row) {
    return null;
  }

  const historyRows = await database
    .select({
      id: occurrenceHistory.id,
      fromStatus: occurrenceHistory.fromStatus,
      toStatus: occurrenceHistory.toStatus,
      note: occurrenceHistory.note,
      createdAt: occurrenceHistory.createdAt,
      changedByName: profiles.name,
      changedByRole: profiles.role,
    })
    .from(occurrenceHistory)
    .innerJoin(profiles, eq(occurrenceHistory.changedById, profiles.id))
    .where(eq(occurrenceHistory.occurrenceId, id))
    .orderBy(asc(occurrenceHistory.createdAt), asc(occurrenceHistory.id));

  const commentRows = await database
    .select({
      id: occurrenceComments.id,
      content: occurrenceComments.content,
      createdAt: occurrenceComments.createdAt,
      authorId: occurrenceComments.authorId,
      authorName: profiles.name,
      authorRole: profiles.role,
    })
    .from(occurrenceComments)
    .innerJoin(profiles, eq(occurrenceComments.authorId, profiles.id))
    .where(eq(occurrenceComments.occurrenceId, id))
    .orderBy(asc(occurrenceComments.createdAt), asc(occurrenceComments.id));

  return {
    occurrence: {
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
    history: historyRows.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
    })),
    comments: commentRows.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}
