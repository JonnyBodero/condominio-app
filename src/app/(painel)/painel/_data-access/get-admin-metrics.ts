import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { occurrences, profiles, units } from "@/db/schema";
import { requireAdmin, requireStaffOrAdmin } from "@/lib/session";

/** Quantidade de unidades com status ATIVA. */
export async function getActiveUnitsCount(): Promise<number> {
  await requireAdmin();
  const database = getDb();

  const [row] = await database
    .select({ total: count() })
    .from(units)
    .where(eq(units.status, "ATIVA"));

  return Number(row?.total ?? 0);
}

/** Quantidade de perfis com papel MORADOR e status ATIVO. */
export async function getActiveResidentsCount(): Promise<number> {
  await requireAdmin();
  const database = getDb();

  const [row] = await database
    .select({ total: count() })
    .from(profiles)
    .where(and(eq(profiles.role, "MORADOR"), eq(profiles.status, "ATIVO")));

  return Number(row?.total ?? 0);
}

/** Quantidade de ocorrências com status ABERTA ou EM_ANDAMENTO. */
export async function getOpenOccurrencesCount(): Promise<number> {
  await requireStaffOrAdmin();
  const database = getDb();

  const [row] = await database
    .select({ total: count() })
    .from(occurrences)
    .where(inArray(occurrences.status, ["ABERTA", "EM_ANDAMENTO"]));

  return Number(row?.total ?? 0);
}
