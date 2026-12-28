import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";

import { getDb } from "@/db";
import {
  occurrences,
  units,
  type OccurrenceCategory,
  type OccurrencePriority,
  type OccurrenceStatus,
} from "@/db/schema";
import { requireResident, requireStaffOrAdmin } from "@/lib/session";

export type DashboardOccurrence = {
  id: string;
  title: string;
  status: OccurrenceStatus;
  priority: OccurrencePriority;
  category: OccurrenceCategory;
  updatedAt: Date;
  unitBlock: string | null;
  unitIdentification: string | null;
};

const occurrenceSelection = {
  id: occurrences.id,
  title: occurrences.title,
  status: occurrences.status,
  priority: occurrences.priority,
  category: occurrences.category,
  updatedAt: occurrences.updatedAt,
  unitBlock: units.block,
  unitIdentification: units.identification,
};

/** As 5 ocorrências atualizadas mais recentemente em todo o condomínio. */
export async function getAdminRecentOccurrences(): Promise<
  DashboardOccurrence[]
> {
  await requireStaffOrAdmin();
  const database = getDb();

  return database
    .select(occurrenceSelection)
    .from(occurrences)
    .leftJoin(units, eq(occurrences.unitId, units.id))
    .orderBy(desc(occurrences.updatedAt), desc(occurrences.createdAt))
    .limit(5);
}

/**
 * Ocorrências próprias do MORADOR autenticado com status ABERTA ou EM_ANDAMENTO,
 * ordenadas pela atualização mais recente.
 */
export async function getResidentOpenOccurrences(): Promise<
  DashboardOccurrence[]
> {
  const user = await requireResident();
  const database = getDb();

  return database
    .select(occurrenceSelection)
    .from(occurrences)
    .leftJoin(units, eq(occurrences.unitId, units.id))
    .where(
      and(
        eq(occurrences.authorId, user.id),
        inArray(occurrences.status, ["ABERTA", "EM_ANDAMENTO"]),
      ),
    )
    .orderBy(desc(occurrences.updatedAt), desc(occurrences.createdAt));
}
