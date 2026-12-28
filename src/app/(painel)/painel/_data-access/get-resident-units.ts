import "server-only";
import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { residentUnits, units } from "@/db/schema";
import { requireResident } from "@/lib/session";

export type ResidentUnitSummary = {
  id: string;
  block: string | null;
  identification: string;
};

/**
 * Busca os ids distintos das unidades ativas vinculadas ao morador.
 * Deve ser usada somente após a validação da sessão/papel do morador.
 */
export async function findActiveResidentUnitIds(
  residentId: string,
): Promise<string[]> {
  const database = getDb();

  const rows = await database
    .selectDistinct({ unitId: residentUnits.unitId })
    .from(residentUnits)
    .innerJoin(units, eq(residentUnits.unitId, units.id))
    .where(
      and(
        eq(residentUnits.residentId, residentId),
        eq(units.status, "ATIVA"),
      ),
    );

  return rows.map((row) => row.unitId);
}

/** Lista as unidades ativas às quais o MORADOR autenticado está vinculado. */
export async function getResidentActiveUnits(): Promise<
  ResidentUnitSummary[]
> {
  const user = await requireResident();
  const database = getDb();

  const rows = await database
    .selectDistinct({
      id: units.id,
      block: units.block,
      identification: units.identification,
    })
    .from(residentUnits)
    .innerJoin(units, eq(residentUnits.unitId, units.id))
    .where(
      and(
        eq(residentUnits.residentId, user.id),
        eq(units.status, "ATIVA"),
      ),
    );

  return [...rows].sort((first, second) => {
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
  });
}
