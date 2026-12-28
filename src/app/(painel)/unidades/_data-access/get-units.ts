import "server-only";
import { and, countDistinct, eq, ilike, or, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import { residentUnits, units } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

import type { UnitFilters, UnitListItem } from "../schema";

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

/** Lista as unidades do condomínio com a contagem de moradores vinculados. */
export async function getUnits(filters: UnitFilters): Promise<UnitListItem[]> {
  await requireAdmin();

  const database = getDb();
  const conditions: SQL[] = [];

  if (filters.status !== "all") {
    conditions.push(eq(units.status, filters.status));
  }

  if (filters.q) {
    const pattern = `%${escapeLikePattern(filters.q)}%`;
    const searchCondition = or(
      ilike(units.identification, pattern),
      ilike(units.block, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const rows = await database
    .select({
      id: units.id,
      block: units.block,
      identification: units.identification,
      floor: units.floor,
      notes: units.notes,
      status: units.status,
      updatedAt: units.updatedAt,
      residentCount: countDistinct(residentUnits.residentId),
    })
    .from(units)
    .leftJoin(residentUnits, eq(residentUnits.unitId, units.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .groupBy(units.id);

  return rows
    .map((row) => ({
      id: row.id,
      block: row.block,
      identification: row.identification,
      floor: row.floor,
      notes: row.notes,
      status: row.status,
      residentCount: Number(row.residentCount ?? 0),
      updatedAt: row.updatedAt.toISOString(),
    }))
    .sort(compareUnitLabels);
}
