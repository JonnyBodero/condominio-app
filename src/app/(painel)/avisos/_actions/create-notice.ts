"use server";

import { getDb } from "@/db";
import { notices } from "@/db/schema";
import { requireStaffOrAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  noticeCreateSchema,
  type NoticeActionResult,
  type NoticeCreateInput,
} from "../schema";
import {
  normalizeNoticeInput,
  NOTICE_EXPIRED_VALIDITY_MESSAGE,
  revalidateNoticePaths,
} from "./shared";

export async function createNoticeAction(
  input: NoticeCreateInput,
): Promise<NoticeActionResult<{ id: string }>> {
  const user = await requireStaffOrAdminFresh();

  const validation = noticeCreateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { publish } = validation.data;
  const data = normalizeNoticeInput(validation.data);
  const now = new Date();

  if (publish && data.expiresAt && data.expiresAt.getTime() <= now.getTime()) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: { expiresAt: [NOTICE_EXPIRED_VALIDITY_MESSAGE] },
    };
  }

  try {
    const database = getDb();
    const [created] = await database
      .insert(notices)
      .values({
        title: data.title,
        content: data.content,
        expiresAt: data.expiresAt,
        status: publish ? "PUBLICADO" : "RASCUNHO",
        publishedAt: publish ? now : null,
        authorId: user.id,
      })
      .returning({ id: notices.id });

    revalidateNoticePaths(created.id);

    return {
      success: true,
      message: publish
        ? "Aviso publicado com sucesso."
        : "Rascunho salvo com sucesso.",
      data: { id: created.id },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar o aviso. Tente novamente.",
    };
  }
}
