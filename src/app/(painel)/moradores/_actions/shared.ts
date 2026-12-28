import "server-only";
import { revalidatePath } from "next/cache";

export const RESIDENT_CONFLICT_MESSAGE =
  "Este morador foi alterado por outra pessoa. Recarregue a página e tente novamente.";

export const RESIDENT_EMAIL_EXISTS_MESSAGE =
  "Já existe um morador cadastrado com este e-mail.";

export const RESIDENT_DUPLICATE_LINK_MESSAGE =
  "Este morador já possui este tipo de vínculo com a unidade.";

export const RESIDENT_INVITE_FAILED_MESSAGE =
  "Não foi possível enviar o convite. Tente novamente.";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string | undefined): string | null {
  const trimmed = phone?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

export function isEmailAlreadyRegisteredError(
  error: { code?: string; message?: string; status?: number } | null,
): boolean {
  if (!error) {
    return false;
  }

  if (error.code === "email_exists" || error.status === 422) {
    return true;
  }

  return error.message?.toLowerCase().includes("already") ?? false;
}

export function revalidateResidentPaths() {
  revalidatePath("/moradores");
  revalidatePath("/unidades");
  revalidatePath("/painel");
}
