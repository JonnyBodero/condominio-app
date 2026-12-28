import "server-only";
import { and, ne, sql, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { units } from "@/db/schema";

import type { UnitFormInput } from "../schema";

export const DUPLICATE_UNIT_MESSAGE =
  "Já existe uma unidade com este bloco e identificação.";

export const UNIT_CONFLICT_MESSAGE =
  "Esta unidade foi alterada por outra pessoa. Recarregue a página e tente novamente.";

export const UNIT_DELETE_BLOCKED_MESSAGE =
  "Não é possível excluir esta unidade porque ela possui vínculos, taxas ou ocorrências. Inative a unidade para preservar o histórico.";

export function normalizeUnitInput(input: UnitFormInput) {
  const identification = input.identification.trim();
  const trimmedBlock = input.block.trim();
  const trimmedFloor = input.floor.trim();
  const trimmedNotes = input.notes.trim();

  return {
    identification,
    block: trimmedBlock === "" ? null : trimmedBlock,
    floor: trimmedFloor === "" ? null : Number(trimmedFloor),
    notes: trimmedNotes === "" ? null : trimmedNotes,
  };
}

export function duplicateUnitCondition(
  identification: string,
  block: string | null,
  excludeId?: string,
): SQL | undefined {
  const conditions: SQL[] = [
    sql`coalesce(lower(${units.block}), '') = ${(block ?? "").toLowerCase()}`,
    sql`lower(${units.identification}) = ${identification.toLowerCase()}`,
  ];

  if (excludeId) {
    conditions.push(ne(units.id, excludeId));
  }

  return and(...conditions);
}

export function revalidateUnitPaths() {
  revalidatePath("/unidades");
  revalidatePath("/moradores");
  revalidatePath("/painel");
}
