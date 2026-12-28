import "server-only";
import { and, eq } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { profiles, type UserRole } from "@/db/schema";
import { isStaffRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type SessionState =
  | { status: "unauthenticated" }
  | { status: "unauthorized" }
  | { status: "authenticated"; user: SessionUser };

const SIGN_OUT_PATH = "/auth/sign-out";

/**
 * Busca o perfil ativo de um usuário pelo id da identidade no Supabase Auth.
 */
export async function getActiveProfileById(
  userId: string,
): Promise<SessionUser | null> {
  const database = getDb();
  const [activeProfile] = await database
    .select({
      id: profiles.id,
      name: profiles.name,
      email: profiles.email,
      role: profiles.role,
    })
    .from(profiles)
    .where(and(eq(profiles.id, userId), eq(profiles.status, "ATIVO")))
    .limit(1);

  return activeProfile ?? null;
}

/**
 * Resolve o perfil para o login por senha: usuário com convite pendente que
 * conclui o primeiro acesso passa automaticamente para ATIVO. Perfis inativos
 * ou inexistentes retornam `null` e não podem entrar.
 */
export async function resolveProfileForSignIn(
  userId: string,
): Promise<SessionUser | null> {
  const database = getDb();
  const [profile] = await database
    .select({
      id: profiles.id,
      name: profiles.name,
      email: profiles.email,
      role: profiles.role,
      status: profiles.status,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  if (!profile || profile.status === "INATIVO") {
    return null;
  }

  if (profile.status === "CONVITE_PENDENTE") {
    const [activatedProfile] = await database
      .update(profiles)
      .set({ status: "ATIVO" })
      .where(
        and(
          eq(profiles.id, userId),
          eq(profiles.status, "CONVITE_PENDENTE"),
        ),
      )
      .returning({
        id: profiles.id,
        name: profiles.name,
        email: profiles.email,
        role: profiles.role,
      });

    if (activatedProfile) {
      return activatedProfile;
    }

    return getActiveProfileById(userId);
  }

  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    role: profile.role,
  };
}

async function loadSessionState(): Promise<SessionState> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { status: "unauthenticated" };
  }

  const activeProfile = await getActiveProfileById(user.id);

  if (!activeProfile) {
    return { status: "unauthorized" };
  }

  return { status: "authenticated", user: activeProfile };
}

async function loadActiveProfile(): Promise<SessionUser | null> {
  const state = await loadSessionState();
  return state.status === "authenticated" ? state.user : null;
}

function getSignOutRedirect(state: SessionState): string {
  const reason = state.status === "unauthorized" ? "acesso-negado" : "sessao";
  return `${SIGN_OUT_PATH}?motivo=${reason}`;
}

/**
 * Lê a sessão e o perfil ativo usando cache privado (`use cache: private`),
 * permitindo ler cookies sem cache compartilhado no servidor. Use em Server
 * Components dentro de um limite `<Suspense>`. Para Server Actions/Route
 * Handlers, prefira as variantes `*Fresh`.
 */
export async function getSessionState(): Promise<SessionState> {
  "use cache: private";
  cacheLife({ stale: 30 });

  return loadSessionState();
}

/**
 * Retorna o usuário autenticado com perfil ativo, ou `null` quando não há
 * sessão válida ou o perfil está inativo/ausente.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const state = await getSessionState();
  return state.status === "authenticated" ? state.user : null;
}

/**
 * Versão sem cache, para Server Actions e Route Handlers: relê a sessão e o
 * perfil ativo no banco a cada chamada (ex.: inativação tem efeito imediato).
 */
export async function getCurrentUserFresh(): Promise<SessionUser | null> {
  return loadActiveProfile();
}

export async function requireAuth(): Promise<SessionUser> {
  const state = await getSessionState();

  if (state.status !== "authenticated") {
    redirect(getSignOutRedirect(state));
  }

  return state.user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();

  if (user.role !== "ADMIN") {
    redirect("/painel");
  }

  return user;
}

export async function requireStaffOrAdmin(): Promise<SessionUser> {
  const user = await requireAuth();

  if (!isStaffRole(user.role)) {
    redirect("/painel");
  }

  return user;
}

export async function requireAdminOrResident(): Promise<SessionUser> {
  const user = await requireAuth();

  if (user.role === "FUNCIONARIO") {
    redirect("/painel");
  }

  return user;
}

export async function requireResident(): Promise<SessionUser> {
  const user = await requireAuth();

  if (user.role !== "MORADOR") {
    redirect("/painel");
  }

  return user;
}

export async function requireAuthFresh(): Promise<SessionUser> {
  const state = await loadSessionState();

  if (state.status !== "authenticated") {
    redirect(getSignOutRedirect(state));
  }

  return state.user;
}

export async function requireAdminFresh(): Promise<SessionUser> {
  const user = await requireAuthFresh();

  if (user.role !== "ADMIN") {
    redirect("/painel");
  }

  return user;
}

export async function requireStaffOrAdminFresh(): Promise<SessionUser> {
  const user = await requireAuthFresh();

  if (!isStaffRole(user.role)) {
    redirect("/painel");
  }

  return user;
}
