"use server";

import { getDb } from "@/db";
import { units } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  unitFormSchema,
  type UnitActionResult,
  type UnitFormInput,
} from "../schema";
import {
  DUPLICATE_UNIT_MESSAGE,
  duplicateUnitCondition,
  normalizeUnitInput,
  revalidateUnitPaths,
} from "./shared";

export async function createUnitAction(
  input: UnitFormInput,
): Promise<UnitActionResult<{ id: string }>> {
  await requireAdminFresh();

  const validation = unitFormSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const data = normalizeUnitInput(validation.data);
  const database = getDb();

  try {
    const [duplicate] = await database
      .select({ id: units.id })
      .from(units)
      .where(duplicateUnitCondition(data.identification, data.block))
      .limit(1);

    if (duplicate) {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { identification: [DUPLICATE_UNIT_MESSAGE] },
      };
    }

    const [created] = await database
      .insert(units)
      .values({
        identification: data.identification,
        block: data.block,
        floor: data.floor,
        notes: data.notes,
        status: "ATIVA",
      })
      .returning({ id: units.id });

    revalidateUnitPaths();

    return {
      success: true,
      message: "Unidade cadastrada com sucesso.",
      data: { id: created.id },
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { identification: [DUPLICATE_UNIT_MESSAGE] },
      };
    }

    return {
      success: false,
      message: "Não foi possível cadastrar a unidade. Tente novamente.",
    };
  }
}
