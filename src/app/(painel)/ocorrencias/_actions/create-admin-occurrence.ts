"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { occurrenceHistory, occurrences, units } from "@/db/schema";
import { requireStaffOrAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  occurrenceAdminCreateSchema,
  type OccurrenceActionResult,
  type OccurrenceAdminCreateInput,
} from "../schema";
import { revalidateOccurrencePaths } from "./shared";

export async function createAdminOccurrenceAction(
  input: OccurrenceAdminCreateInput,
): Promise<OccurrenceActionResult<{ id: string }>> {
  const user = await requireStaffOrAdminFresh();

  const validation = occurrenceAdminCreateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const data = validation.data;
  const unitId = data.unitId === "" ? null : data.unitId;

  try {
    const database = getDb();

    if (unitId) {
      const [unit] = await database
        .select({ id: units.id })
        .from(units)
        .where(eq(units.id, unitId))
        .limit(1);

      if (!unit) {
        return {
          success: false,
          message: "Verifique os campos informados.",
          code: "VALIDATION",
          errors: { unitId: ["Unidade não encontrada."] },
        };
      }
    }

    const created = await database.transaction(async (transaction) => {
      const [occurrence] = await transaction
        .insert(occurrences)
        .values({
          title: data.title,
          description: data.description,
          category: data.category,
          unitId,
          priority: data.priority,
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
      message: "Ocorrência registrada com sucesso.",
      data: { id: created.id },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível registrar a ocorrência. Tente novamente.",
    };
  }
}
