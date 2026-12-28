"use server";

import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import {
  occurrenceHistory,
  occurrences,
  residentUnits,
  units,
} from "@/db/schema";
import { requireAuthFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  occurrenceResidentCreateSchema,
  type OccurrenceActionResult,
  type OccurrenceResidentCreateInput,
} from "../schema";
import { revalidateOccurrencePaths } from "./shared";

export async function createResidentOccurrenceAction(
  input: OccurrenceResidentCreateInput,
): Promise<OccurrenceActionResult<{ id: string }>> {
  const user = await requireAuthFresh();

  if (user.role !== "MORADOR") {
    return {
      success: false,
      message: "Ação não autorizada.",
      code: "FORBIDDEN",
    };
  }

  const validation = occurrenceResidentCreateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const data = validation.data;

  try {
    const database = getDb();
    const [linkedUnit] = await database
      .select({ id: units.id })
      .from(residentUnits)
      .innerJoin(units, eq(residentUnits.unitId, units.id))
      .where(
        and(
          eq(residentUnits.residentId, user.id),
          eq(residentUnits.unitId, data.unitId),
          eq(units.status, "ATIVA"),
        ),
      )
      .limit(1);

    if (!linkedUnit) {
      return {
        success: false,
        message: "Selecione uma unidade ativa vinculada a você.",
        code: "VALIDATION",
        errors: {
          unitId: ["Selecione uma unidade ativa vinculada a você."],
        },
      };
    }

    const created = await database.transaction(async (transaction) => {
      const [occurrence] = await transaction
        .insert(occurrences)
        .values({
          title: data.title,
          description: data.description,
          category: data.category,
          unitId: data.unitId,
          priority: "MEDIA",
          status: "ABERTA",
          authorId: user.id,
        })
        .returning({ id: occurrences.id });

      await transaction.insert(occurrenceHistory).values({
        occurrenceId: occurrence.id,
        fromStatus: null,
        toStatus: "ABERTA",
        changedById: user.id,
        note: null,
      });

      return occurrence;
    });

    revalidateOccurrencePaths(created.id);

    return {
      success: true,
      message: "Ocorrência aberta com sucesso.",
      data: { id: created.id },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível abrir a ocorrência. Tente novamente.",
    };
  }
}
