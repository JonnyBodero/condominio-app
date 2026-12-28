"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { notices } from "@/db/schema";
import { requireStaffOrAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  noticeUpdateSchema,
  type NoticeActionResult,
  type NoticeUpdateInput,
} from "../schema";
import {
  normalizeNoticeInput,
  NOTICE_CONFLICT_MESSAGE,
  NOTICE_EXPIRED_VALIDITY_MESSAGE,
  revalidateNoticePaths,
} from "./shared";

type UpdateOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "expired" };

export async function updateNoticeAction(
  input: NoticeUpdateInput,
): Promise<NoticeActionResult<{ updatedAt: string }>> {
  await requireStaffOrAdminFresh();

  const validation = noticeUpdateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const data = normalizeNoticeInput(validation.data);
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();
  const now = new Date();

  try {
    const outcome = await database.transaction<UpdateOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: notices.id,
            status: notices.status,
            updatedAt: notices.updatedAt,
          })
          .from(notices)
          .where(eq(notices.id, id))
          .for("update");

        if (!current) {
          return { kind: "not-found" };
        }

        if (current.updatedAt.getTime() !== expectedDate.getTime()) {
          return { kind: "conflict" };
        }

        if (
          current.status === "PUBLICADO" &&
          data.expiresAt &&
          data.expiresAt.getTime() <= now.getTime()
        ) {
          return { kind: "expired" };
        }

        const [updated] = await transaction
          .update(notices)
          .set({
            title: data.title,
            content: data.content,
            expiresAt: data.expiresAt,
          })
          .where(eq(notices.id, id))
          .returning({ updatedAt: notices.updatedAt });

        return {
          kind: "ok",
          updatedAt: updated.updatedAt.toISOString(),
        };
      },
    );

    if (outcome.kind === "not-found") {
      return {
        success: false,
        message: "Aviso não encontrado. Recarregue a página.",
        code: "NOT_FOUND",
      };
    }

    if (outcome.kind === "conflict") {
      return {
        success: false,
        message: NOTICE_CONFLICT_MESSAGE,
        code: "CONFLICT",
      };
    }

    if (outcome.kind === "expired") {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "VALIDATION",
        errors: { expiresAt: [NOTICE_EXPIRED_VALIDITY_MESSAGE] },
      };
    }

    revalidateNoticePaths(id);

    return {
      success: true,
      message: "Aviso atualizado com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar o aviso. Tente novamente.",
    };
  }
}
