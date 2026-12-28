"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { residentUnits } from "@/db/schema";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  removeResidentLinkSchema,
  type RemoveResidentLinkInput,
  type ResidentActionResult,
} from "../schema";
import { revalidateResidentPaths } from "./shared";

export async function removeResidentLinkAction(
  input: RemoveResidentLinkInput,
): Promise<ResidentActionResult> {
  await requireAdminFresh();

  const validation = removeResidentLinkSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Vínculo inválido.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id } = validation.data;
  const database = getDb();

  try {
    const [deleted] = await database
      .delete(residentUnits)
      .where(eq(residentUnits.id, id))
      .returning({ id: residentUnits.id });

    if (!deleted) {
      return {
        success: false,
        message: "Vínculo não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    revalidateResidentPaths();

    return {
      success: true,
      message: "Vínculo removido com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível remover o vínculo. Tente novamente.",
    };
  }
}
