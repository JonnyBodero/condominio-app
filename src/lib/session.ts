import "server-only";
import { createHash } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getDb } from "@/db";
import { profiles, sessions, type UserRole } from "@/db/schema";
import { isStaffRole } from "@/lib/roles";
import { SESSION_COOKIE_NAME } from "@/lib/session-cookie";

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

/**
 * Lê somente o cookie da sessão em cache privado (`use cache: private`), sem
 * tocar no banco nem em valores instáveis durante o prerender.
 */
async function getSessionCookieToken(): Promise<string | undefined> {
  "use cache: private";
  cacheLife({ stale: 30 });

  return (await cookies()).get(SESSION_COOKIE_NAME)?.value;
}

/**
 * Valida a sessão contra o Postgres em tempo de requisição. `connection()`
 * é obrigatório antes do acesso ao banco e à data atual: sem ele, o driver
 * Postgres (nonce SCRAM via `crypto.randomBytes`) e `new Date()` são avaliados
 * em um work unit de prerender e disparam o erro de Blocking Route.
 */
async function loadSessionState(): Promise<SessionState> {
  const token = await getSessionCookieToken();

  if (!token) {
    return { status: "unauthenticated" };
  }

  await connection();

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
 * Lê a sessão e o perfil ativo. O cookie é lido em cache privado e a
 * validação no banco acontece a cada requisição, garantindo revogação imediata.
 * Use em Server Components dentro de um limite `<Suspense>`. Para Server
 * Actions/Route Handlers, prefira as variantes `*Fresh`.
 */
export async function getSessionState(): Promise<SessionState> {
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
