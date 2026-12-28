"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { notices } from "@/db/schema";
import { requireStaffOrAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  noticeIdSchema,
  type NoticeActionResult,
  type NoticeIdInput,
} from "../schema";
import { revalidateNoticePaths } from "./shared";

export async function deleteNoticeAction(
  input: NoticeIdInput,
): Promise<NoticeActionResult> {
  await requireStaffOrAdminFresh();

  const validation = noticeIdSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Aviso inválido.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id } = validation.data;
  const database = getDb();

  try {
    const [deleted] = await database
      .delete(notices)
      .where(eq(notices.id, id))
      .returning({ id: notices.id });

    if (!deleted) {
      return {
        success: false,
        message: "Aviso não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    revalidateNoticePaths(id);

    return {
      success: true,
      message: "Aviso excluído com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível excluir o aviso. Tente novamente.",
    };
  }
}
