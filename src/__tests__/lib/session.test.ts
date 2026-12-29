import { cacheLife } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { SESSION_COOKIE_NAME } from "@/lib/session-cookie";
import {
  getActiveProfileById,
  getCurrentUser,
  getCurrentUserFresh,
  getSessionState,
  requireAdmin,
  requireAdminFresh,
  requireAdminOrResident,
  requireAuth,
  requireAuthFresh,
  requireResident,
  requireStaffOrAdmin,
  requireStaffOrAdminFresh,
  resolveProfileForSignIn,
  type SessionUser,
} from "@/lib/session";

jest.mock("next/cache", () => ({
  cacheLife: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
}));

jest.mock("next/server", () => ({
  connection: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/db", () => ({
  getDb: jest.fn(),
}));

const mockedGetDb = jest.mocked(getDb);
const mockedCookies = jest.mocked(cookies);
const mockedRedirect = jest.mocked(redirect);
const mockedCacheLife = jest.mocked(cacheLife);

const residentProfile: SessionUser = {
  id: "user-resident",
  name: "Ana Silva",
  email: "ana@example.com",
  role: "MORADOR",
};

const adminProfile: SessionUser = {
  id: "user-admin",
  name: "Bruno Souza",
  email: "bruno@example.com",
  role: "ADMIN",
};

const staffProfile: SessionUser = {
  id: "user-staff",
  name: "Carla Lima",
  email: "carla@example.com",
  role: "FUNCIONARIO",
};

type Row = Record<string, unknown>;

type DbMock = {
  select: jest.Mock;
  update: jest.Mock;
};

type DbMockState = {
  db: DbMock;
  selectResults: Row[][];
  updateResults: Row[][];
};

function createDbMock(): DbMockState {
  const selectResults: Row[][] = [];
  const updateResults: Row[][] = [];

  const db: DbMock = {
    select: jest.fn(() => {
      const result = selectResults.shift() ?? [];
      const chain: Record<string, unknown> = {};

      chain.from = jest.fn(() => chain);
      chain.innerJoin = jest.fn(() => chain);
      chain.where = jest.fn(() => chain);
      chain.limit = jest.fn().mockResolvedValue(result);

      return chain;
    }),
    update: jest.fn(() => {
      const result = updateResults.shift() ?? [];

      return {
        set: jest.fn(() => ({
          where: jest.fn(() => ({
            returning: jest.fn().mockResolvedValue(result),
          })),
        })),
      };
    }),
  };

  return { db, selectResults, updateResults };
}

function applyDbMock(state: DbMockState): void {
  mockedGetDb.mockReturnValue(state.db as unknown as ReturnType<typeof getDb>);
}

function mockSessionCookie(token?: string): void {
  mockedCookies.mockResolvedValue({
    get: jest.fn((name: string) =>
      name === SESSION_COOKIE_NAME && token
        ? { name, value: token }
        : undefined,
    ),
    set: jest.fn(),
    delete: jest.fn(),
  } as unknown as Awaited<ReturnType<typeof cookies>>);
}

function mockActiveSession(
  profile: SessionUser,
  options?: { status?: string },
): DbMockState {
  mockSessionCookie(`token-${profile.id}`);
  const state = createDbMock();
  state.selectResults.push([
    { ...profile, status: options?.status ?? "ATIVO" },
  ]);
  applyDbMock(state);
  return state;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("getActiveProfileById", () => {
  it("retorna o perfil ativo encontrado", async () => {
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    applyDbMock(state);

    await expect(getActiveProfileById("user-resident")).resolves.toEqual(
      residentProfile,
    );
    expect(state.db.select).toHaveBeenCalledTimes(1);
  });

  it("retorna null quando o perfil não existe ou está inativo", async () => {
    const state = createDbMock();
    state.selectResults.push([]);
    applyDbMock(state);

    await expect(getActiveProfileById("user-inexistente")).resolves.toBeNull();
  });
});

describe("resolveProfileForSignIn", () => {
  it("retorna null quando o perfil não existe", async () => {
    const state = createDbMock();
    state.selectResults.push([]);
    applyDbMock(state);

    await expect(resolveProfileForSignIn("user-x")).resolves.toBeNull();
    expect(state.db.update).not.toHaveBeenCalled();
  });

  it("retorna null para perfil inativo sem atualizar o status", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...residentProfile, status: "INATIVO" }]);
    applyDbMock(state);

    await expect(
      resolveProfileForSignIn(residentProfile.id),
    ).resolves.toBeNull();
    expect(state.db.update).not.toHaveBeenCalled();
  });

  it("retorna o usuário de perfil ativo sem o campo status", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...adminProfile, status: "ATIVO" }]);
    applyDbMock(state);

    await expect(resolveProfileForSignIn(adminProfile.id)).resolves.toEqual(
      adminProfile,
    );
    expect(state.db.update).not.toHaveBeenCalled();
  });

  it("ativa convite pendente no primeiro acesso e retorna o perfil atualizado", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...residentProfile, status: "CONVITE_PENDENTE" }]);
    state.updateResults.push([residentProfile]);
    applyDbMock(state);

    await expect(
      resolveProfileForSignIn(residentProfile.id),
    ).resolves.toEqual(residentProfile);
    expect(state.db.update).toHaveBeenCalledTimes(1);
  });

  it("faz fallback para o perfil ativo quando o convite foi ativado em paralelo", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...residentProfile, status: "CONVITE_PENDENTE" }]);
    state.updateResults.push([]);
    state.selectResults.push([residentProfile]);
    applyDbMock(state);

    await expect(
      resolveProfileForSignIn(residentProfile.id),
    ).resolves.toEqual(residentProfile);
    expect(state.db.select).toHaveBeenCalledTimes(2);
  });

  it("retorna null quando o convite não pôde ser ativado e não há perfil ativo", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...residentProfile, status: "CONVITE_PENDENTE" }]);
    state.updateResults.push([]);
    state.selectResults.push([]);
    applyDbMock(state);

    await expect(
      resolveProfileForSignIn(residentProfile.id),
    ).resolves.toBeNull();
  });
});

describe("getSessionState / getCurrentUser", () => {
  it("retorna unauthenticated quando não há cookie de sessão", async () => {
    mockSessionCookie(undefined);

    await expect(getSessionState()).resolves.toEqual({
      status: "unauthenticated",
    });
    expect(mockedGetDb).not.toHaveBeenCalled();
  });

  it("retorna unauthenticated quando a sessão não existe ou expirou no Postgres", async () => {
    mockSessionCookie("token-expirado");
    const state = createDbMock();
    applyDbMock(state);

    await expect(getSessionState()).resolves.toEqual({
      status: "unauthenticated",
    });
    expect(state.db.select).toHaveBeenCalledTimes(1);
  });

  it("retorna unauthorized quando a sessão aponta para perfil inativo", async () => {
    mockActiveSession(residentProfile, { status: "INATIVO" });

    await expect(getSessionState()).resolves.toEqual({
      status: "unauthorized",
    });
  });

  it("retorna authenticated com o perfil ativo e configura o cache privado", async () => {
    mockActiveSession(residentProfile);

    await expect(getSessionState()).resolves.toEqual({
      status: "authenticated",
      user: residentProfile,
    });
    expect(mockedCacheLife).toHaveBeenCalledWith({ stale: 30 });
  });

  it("getCurrentUser retorna o usuário autenticado ou null", async () => {
    mockActiveSession(adminProfile);

    await expect(getCurrentUser()).resolves.toEqual(adminProfile);

    mockSessionCookie(undefined);
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("getCurrentUserFresh valida a sessão diretamente no banco", async () => {
    const state = mockActiveSession(residentProfile);

    await expect(getCurrentUserFresh()).resolves.toEqual(residentProfile);
    expect(state.db.select).toHaveBeenCalledTimes(1);
  });

  it("getCurrentUserFresh retorna null para sessão sem cookie", async () => {
    mockSessionCookie(undefined);

    await expect(getCurrentUserFresh()).resolves.toBeNull();
  });
});

describe("requireAuth / requireAdmin / requireResident", () => {
  it("requireAuth retorna o usuário autenticado", async () => {
    mockActiveSession(residentProfile);

    await expect(requireAuth()).resolves.toEqual(residentProfile);
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("requireAuth redireciona sessão ausente para sign-out motivo=sessao", async () => {
    mockSessionCookie(undefined);

    await expect(requireAuth()).rejects.toThrow(
      "REDIRECT:/auth/sign-out?motivo=sessao",
    );
    expect(mockedRedirect).toHaveBeenCalledWith(
      "/auth/sign-out?motivo=sessao",
    );
  });

  it("requireAuth redireciona perfil sem autorização para motivo=acesso-negado", async () => {
    mockActiveSession(residentProfile, { status: "INATIVO" });

    await expect(requireAuth()).rejects.toThrow(
      "REDIRECT:/auth/sign-out?motivo=acesso-negado",
    );
    expect(mockedRedirect).toHaveBeenCalledWith(
      "/auth/sign-out?motivo=acesso-negado",
    );
  });

  it("requireAuthFresh também valida a sessão sem cache", async () => {
    mockActiveSession(adminProfile);

    await expect(requireAuthFresh()).resolves.toEqual(adminProfile);

    mockSessionCookie(undefined);
    await expect(requireAuthFresh()).rejects.toThrow(
      "REDIRECT:/auth/sign-out?motivo=sessao",
    );
  });

  it("requireAdmin retorna o administrador autenticado", async () => {
    mockActiveSession(adminProfile);

    await expect(requireAdmin()).resolves.toEqual(adminProfile);
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("requireAdmin redireciona morador para /painel", async () => {
    mockActiveSession(residentProfile);

    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/painel");
    expect(mockedRedirect).toHaveBeenCalledWith("/painel");
  });

  it("requireAdmin bloqueia FUNCIONARIO nas rotas administrativas", async () => {
    mockActiveSession(staffProfile);

    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireAdminFresh redireciona morador para /painel", async () => {
    mockActiveSession(residentProfile);

    await expect(requireAdminFresh()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireAdminFresh bloqueia FUNCIONARIO", async () => {
    mockActiveSession(staffProfile);

    await expect(requireAdminFresh()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireStaffOrAdmin permite ADMIN e FUNCIONARIO", async () => {
    mockActiveSession(staffProfile);

    await expect(requireStaffOrAdmin()).resolves.toEqual(staffProfile);

    mockActiveSession(adminProfile);

    await expect(requireStaffOrAdmin()).resolves.toEqual(adminProfile);
  });

  it("requireStaffOrAdmin redireciona MORADOR para /painel", async () => {
    mockActiveSession(residentProfile);

    await expect(requireStaffOrAdmin()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireStaffOrAdminFresh permite FUNCIONARIO e bloqueia MORADOR", async () => {
    mockActiveSession(staffProfile);

    await expect(requireStaffOrAdminFresh()).resolves.toEqual(staffProfile);

    mockActiveSession(residentProfile);

    await expect(requireStaffOrAdminFresh()).rejects.toThrow(
      "REDIRECT:/painel",
    );
  });

  it("requireAdminOrResident bloqueia FUNCIONARIO nas rotas financeiras", async () => {
    mockActiveSession(staffProfile);

    await expect(requireAdminOrResident()).rejects.toThrow(
      "REDIRECT:/painel",
    );
  });

  it("requireAdminOrResident permite ADMIN e MORADOR", async () => {
    mockActiveSession(residentProfile);

    await expect(requireAdminOrResident()).resolves.toEqual(residentProfile);

    mockActiveSession(adminProfile);

    await expect(requireAdminOrResident()).resolves.toEqual(adminProfile);
  });

  it("requireResident retorna o morador autenticado", async () => {
    mockActiveSession(residentProfile);

    await expect(requireResident()).resolves.toEqual(residentProfile);
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("requireResident redireciona administrador para /painel", async () => {
    mockActiveSession(adminProfile);

    await expect(requireResident()).rejects.toThrow("REDIRECT:/painel");
    expect(mockedRedirect).toHaveBeenCalledWith("/painel");
  });
});
