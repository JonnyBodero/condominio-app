import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { invalidateCurrentSession } from "@/lib/session";
import { SESSION_COOKIE_NAME } from "@/lib/session-cookie";

const ALLOWED_REASONS = new Set(["sessao", "acesso-negado"]);

/**
 * Encerra a sessão no banco, limpa o cookie de sessão própria e redireciona
 * para o login. Também é usado quando a sessão expira ou o perfil fica inativo.
 */
export async function GET(request: Request) {
  try {
    await invalidateCurrentSession();
  } catch {
    // Mesmo que a remoção no banco falhe, o cookie local é limpo abaixo.
  }

  try {
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, "", { maxAge: 0, path: "/" });
  } catch {
    // Sem permissão para alterar cookies: o redirecionamento ao login segue.
  }

  const motivo = new URL(request.url).searchParams.get("motivo");
  const query =
    motivo && ALLOWED_REASONS.has(motivo) ? `?motivo=${motivo}` : "";

  redirect(`/login${query}`);
}
