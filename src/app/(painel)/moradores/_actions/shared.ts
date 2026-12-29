import "server-only";
import { revalidatePath } from "next/cache";

import {
  AUTH_EMAIL_INVALID_MESSAGE,
  AUTH_EMAIL_SEND_FAILED_MESSAGE,
  AUTH_INVITE_FAILED_MESSAGE,
  AUTH_INVITE_NOT_CONFIGURED_MESSAGE,
  AUTH_RATE_LIMIT_MESSAGE,
  classifyAuthEmailError,
  getAuthEmailErrorMessage,
  isEmailAlreadyRegisteredError,
  normalizeEmail,
  type AuthEmailErrorKind,
  type AuthEmailErrorLike,
} from "@/lib/auth-errors";

export const RESIDENT_CONFLICT_MESSAGE =
  "Este morador foi alterado por outra pessoa. Recarregue a página e tente novamente.";

export const RESIDENT_EMAIL_EXISTS_MESSAGE =
  "Já existe um morador cadastrado com este e-mail.";

export const RESIDENT_DUPLICATE_LINK_MESSAGE =
  "Este morador já possui este tipo de vínculo com a unidade.";

export const RESIDENT_INVITE_FAILED_MESSAGE = AUTH_INVITE_FAILED_MESSAGE;
export const RESIDENT_INVITE_NOT_CONFIGURED_MESSAGE =
  AUTH_INVITE_NOT_CONFIGURED_MESSAGE;
export const RESIDENT_INVITE_INVALID_EMAIL_MESSAGE = AUTH_EMAIL_INVALID_MESSAGE;
export const RESIDENT_INVITE_RATE_LIMIT_MESSAGE = AUTH_RATE_LIMIT_MESSAGE;
export const RESIDENT_INVITE_SMTP_FAILED_MESSAGE =
  AUTH_EMAIL_SEND_FAILED_MESSAGE;

export const RESIDENT_DELETE_BLOCKED_MESSAGE =
  "Não é possível excluir este morador porque ele possui histórico ou vínculos (ocorrências, comentários, histórico ou taxas). Preserve a auditoria: desvincule o morador das unidades e inative-o.";

export type ResidentInviteErrorKind = AuthEmailErrorKind;
export type ResidentAuthErrorLike = AuthEmailErrorLike;

export { isEmailAlreadyRegisteredError, normalizeEmail };

export function classifyResidentInviteError(
  error: ResidentAuthErrorLike | null,
): ResidentInviteErrorKind {
  return classifyAuthEmailError(error);
}

export function getResidentInviteErrorMessage(
  error: ResidentAuthErrorLike | null,
): string {
  return getAuthEmailErrorMessage(error);
}

export function normalizePhone(phone: string | undefined): string | null {
  const trimmed = phone?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

export function revalidateResidentPaths() {
  revalidatePath("/moradores");
  revalidatePath("/usuarios");
  revalidatePath("/unidades");
  revalidatePath("/painel");
}
