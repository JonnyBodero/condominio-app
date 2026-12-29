import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { profiles, sessions, type UserRole } from "@/db/schema";
import { isStaffRole } from "@/lib/roles";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/session-cookie";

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

/** Hash do token de sessão armazenado no banco (o token em claro nunca é salvo). */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function getSessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

/** Cria uma sessão no Postgres e grava o cookie HttpOnly no cliente. */
export async function createUserSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  const database = getDb();

  await database.insert(sessions).values({
    tokenHash: hashSessionToken(token),
    userId,
    expiresAt,
  });

  (await cookies()).set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(expiresAt));
}

/** Remove a sessão atual do banco e limpa o cookie do navegador. */
export async function invalidateCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await getDb()
      .delete(sessions)
      .where(eq(sessions.tokenHash, hashSessionToken(token)));
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", { maxAge: 0, path: "/" });
}

/** Revoga todas as sessões de um usuário (usado ao inativar ou excluir). */
export async function deleteSessionsByUserId(userId: string): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.userId, userId));
}

/**
 * Busca o perfil ativo de um usuário pelo id.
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
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return { status: "unauthenticated" };
  }

  const database = getDb();
  const [row] = await database
    .select({
      id: profiles.id,
      name: profiles.name,
      email: profiles.email,
      role: profiles.role,
      status: profiles.status,
    })
    .from(sessions)
    .innerJoin(profiles, eq(sessions.userId, profiles.id))
    .where(
      and(
        eq(sessions.tokenHash, hashSessionToken(token)),
        gt(sessions.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!row) {
    return { status: "unauthenticated" };
  }

  if (row.status !== "ATIVO") {
    return { status: "unauthorized" };
  }

  return {
    status: "authenticated",
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
    },
  };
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
