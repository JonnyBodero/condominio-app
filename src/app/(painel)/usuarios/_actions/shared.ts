import "server-only";
import { revalidatePath } from "next/cache";

import { AUTH_INVITE_NOT_CONFIGURED_MESSAGE } from "@/lib/auth-errors";

export const USER_CONFLICT_MESSAGE =
  "Este usuário foi alterado por outra pessoa. Recarregue a página e tente novamente.";

export const USER_INVITE_NOT_CONFIGURED_MESSAGE =
  AUTH_INVITE_NOT_CONFIGURED_MESSAGE;

export const USER_EMAIL_EXISTS_MESSAGE =
  "Já existe um usuário cadastrado com este e-mail.";

export const USER_DELETE_BLOCKED_MESSAGE =
  "Não é possível excluir este usuário porque ele possui histórico ou vínculos (ocorrências, comentários, histórico, taxas ou avisos). Preserve a auditoria: desvincule o morador das unidades, se aplicável, e inative o usuário.";

export const USER_SELF_ACTION_FORBIDDEN_MESSAGE =
  "Você não pode executar esta ação no seu próprio usuário.";

export function revalidateUserPaths() {
  revalidatePath("/usuarios");
  revalidatePath("/moradores");
  revalidatePath("/painel");
  revalidatePath("/", "layout");
}
