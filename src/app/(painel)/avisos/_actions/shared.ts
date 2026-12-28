import "server-only";
import { revalidatePath } from "next/cache";

import { parseBrazilDateTime, type NoticeFormInput } from "../schema";

export const NOTICE_CONFLICT_MESSAGE =
  "Este aviso foi alterado por outra pessoa. Recarregue a página e tente novamente.";

export const NOTICE_EXPIRED_VALIDITY_MESSAGE =
  "A validade de um aviso publicado deve estar no futuro. Ajuste a data ou remova a validade.";

export function normalizeNoticeInput(input: NoticeFormInput) {
  const title = input.title.trim();
  const content = input.content.trim();
  const rawExpiresAt = input.expiresAt.trim();

  return {
    title,
    content,
    expiresAt:
      rawExpiresAt === "" ? null : parseBrazilDateTime(rawExpiresAt),
  };
}

export function revalidateNoticePaths(id?: string) {
  revalidatePath("/avisos");

  if (id) {
    revalidatePath(`/avisos/${id}`);
  }

  revalidatePath("/painel");
}
