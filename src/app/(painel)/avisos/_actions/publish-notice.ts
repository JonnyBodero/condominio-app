"use server";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { notices } from "@/db/schema";
import { requireStaffOrAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  noticeStatusActionSchema,
  type NoticeActionResult,
  type NoticeStatusActionInput,
} from "../schema";
import {
  NOTICE_CONFLICT_MESSAGE,
  NOTICE_EXPIRED_VALIDITY_MESSAGE,
  revalidateNoticePaths,
} from "./shared";

type PublishOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "already-published"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "expired" };

export async function publishNoticeAction(
  input: NoticeStatusActionInput,
): Promise<NoticeActionResult<{ updatedAt: string }>> {
  await requireStaffOrAdminFresh();

  const validation = noticeStatusActionSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os dados informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const { id, expectedUpdatedAt } = validation.data;
  const expectedDate = new Date(expectedUpdatedAt);
  const database = getDb();

  try {
    const outcome = await database.transaction<PublishOutcome>(
      async (transaction) => {
        const [current] = await transaction
          .select({
            id: notices.id,
            status: notices.status,
            expiresAt: notices.expiresAt,
            publishedAt: notices.publishedAt,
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

        const now = new Date();

        if (current.expiresAt && current.expiresAt.getTime() <= now.getTime()) {
          return { kind: "expired" };
        }

        if (current.status === "PUBLICADO") {
          return {
            kind: "already-published",
            updatedAt: current.updatedAt.toISOString(),
          };
        }

        const [updated] = await transaction
          .update(notices)
          .set({
            status: "PUBLICADO",
            publishedAt: current.publishedAt ?? now,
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
        message: NOTICE_EXPIRED_VALIDITY_MESSAGE,
        code: "BLOCKED",
      };
    }

    if (outcome.kind === "already-published") {
      return {
        success: true,
        message: "Este aviso já está publicado.",
        data: { updatedAt: outcome.updatedAt },
      };
    }

    revalidateNoticePaths(id);

    return {
      success: true,
      message: "Aviso publicado com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível publicar o aviso. Tente novamente.",
    };
  }
}
