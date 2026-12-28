import "server-only";
import {
  and,
  eq,
  exists,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { getDb } from "@/db";
import { profiles, residentUnits, units } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

import type {
  ResidentFilters,
  ResidentLinkItem,
  ResidentListItem,
  UnitOption,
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

function compareLinks(first: ResidentLinkItem, second: ResidentLinkItem) {
  const unitComparison = compareUnitLabels(
    { block: first.unitBlock, identification: first.unitIdentification },
    { block: second.unitBlock, identification: second.unitIdentification },
  );

  if (unitComparison !== 0) {
    return unitComparison;
  }

  return first.linkType.localeCompare(second.linkType);
}

/** Lista os moradores com seus vínculos e aplica busca/filtros. */
export async function getResidents(
  filters: ResidentFilters,
): Promise<ResidentListItem[]> {
  await requireAdmin();

  const database = getDb();
  const conditions: SQL[] = [eq(profiles.role, "MORADOR")];

  if (filters.status !== "all") {
    conditions.push(eq(profiles.status, filters.status));
  }

  if (filters.q) {
    const pattern = `%${escapeLikePattern(filters.q)}%`;
    const searchCondition = or(
      ilike(profiles.name, pattern),
      ilike(profiles.email, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (filters.unitId) {
    const unitId = filters.unitId;
    conditions.push(
      exists(
        database
          .select({ one: sql`1` })
          .from(residentUnits)
          .where(
            and(
              eq(residentUnits.residentId, profiles.id),
              eq(residentUnits.unitId, unitId),
            ),
          ),
      ),
    );
  }

  const residentRows = await database
    .select({
      id: profiles.id,
      name: profiles.name,
      email: profiles.email,
      phone: profiles.phone,
      status: profiles.status,
      updatedAt: profiles.updatedAt,
    })
    .from(profiles)
    .where(and(...conditions));

  if (residentRows.length === 0) {
    return [];
  }

  const residentIds = residentRows.map((resident) => resident.id);
  const linkRows = await database
    .select({
      id: residentUnits.id,
      residentId: residentUnits.residentId,
      unitId: residentUnits.unitId,
      linkType: residentUnits.linkType,
      unitBlock: units.block,
      unitIdentification: units.identification,
      unitStatus: units.status,
    })
    .from(residentUnits)
    .innerJoin(units, eq(residentUnits.unitId, units.id))
    .where(inArray(residentUnits.residentId, residentIds));

  const linksByResident = new Map<string, ResidentLinkItem[]>();

  for (const link of linkRows) {
    const list = linksByResident.get(link.residentId) ?? [];
    list.push({
      id: link.id,
      unitId: link.unitId,
      linkType: link.linkType,
      unitBlock: link.unitBlock,
      unitIdentification: link.unitIdentification,
      unitStatus: link.unitStatus,
    });
    linksByResident.set(link.residentId, list);
  }

  return residentRows
    .map((resident) => ({
      id: resident.id,
      name: resident.name,
      email: resident.email,
      phone: resident.phone,
      status: resident.status,
      updatedAt: resident.updatedAt.toISOString(),
      links: (linksByResident.get(resident.id) ?? []).sort(compareLinks),
    }))
    .sort((first, second) =>
      first.name.localeCompare(second.name, "pt-BR", {
        sensitivity: "base",
        numeric: true,
      }),
    );
}

/** Lista as unidades disponíveis para filtro e seleção de vínculos. */
export async function getResidentUnitOptions(): Promise<UnitOption[]> {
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

  return rows.sort(compareUnitLabels);
}
