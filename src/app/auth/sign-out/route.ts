import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

const ALLOWED_REASONS = new Set(["sessao", "acesso-negado"]);

/**
 * Encerra a sessão no servidor, limpa os cookies do Supabase Auth e redireciona
 * para o login. Também é usado quando a sessão expira ou o perfil fica inativo.
 */
export async function GET(request: Request) {
  const cookieStore = await cookies();
  const authCookieNames = cookieStore
    .getAll()
    .filter((cookie) => cookie.name.startsWith("sb-"))
    .map((cookie) => cookie.name);

  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Mesmo que o provedor falhe, os cookies locais são limpos abaixo.
  }

  for (const name of authCookieNames) {
    try {
      cookieStore.set(name, "", { maxAge: 0, path: "/" });
    } catch {
      // Sem permissão para alterar cookies: o redirecionamento ao login segue.
    }
  }

  const motivo = new URL(request.url).searchParams.get("motivo");
  const query =
    motivo && ALLOWED_REASONS.has(motivo) ? `?motivo=${motivo}` : "";

  redirect(`/login${query}`);
}
