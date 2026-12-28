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
import { NOTICE_CONFLICT_MESSAGE, revalidateNoticePaths } from "./shared";

type UnpublishOutcome =
  | { kind: "ok"; updatedAt: string }
  | { kind: "not-found" }
  | { kind: "conflict" }
  | { kind: "invalid-status" };

export async function unpublishNoticeAction(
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
    const outcome = await database.transaction<UnpublishOutcome>(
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

        if (current.status !== "PUBLICADO") {
          return { kind: "invalid-status" };
        }

        const [updated] = await transaction
          .update(notices)
          .set({ status: "DESPUBLICADO" })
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

    if (outcome.kind === "invalid-status") {
      return {
        success: false,
        message: "Apenas avisos publicados podem ser despublicados.",
        code: "INVALID_STATUS",
      };
    }

    revalidateNoticePaths(id);

    return {
      success: true,
      message: "Aviso despublicado com sucesso.",
      data: { updatedAt: outcome.updatedAt },
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível despublicar o aviso. Tente novamente.",
    };
  }
}
