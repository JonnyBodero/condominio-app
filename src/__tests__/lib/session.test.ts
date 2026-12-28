import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { createClient } from "@/lib/supabase/server";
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

jest.mock("@/db", () => ({
  getDb: jest.fn(),
}));

jest.mock("@/lib/supabase/server", () => ({
  createClient: jest.fn(),
}));

const mockedGetDb = jest.mocked(getDb);
const mockedCreateClient = jest.mocked(createClient);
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

      return {
        from: jest.fn(() => ({
          where: jest.fn(() => ({
            limit: jest.fn().mockResolvedValue(result),
          })),
        })),
      };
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

function useDbMock(state: DbMockState): void {
  mockedGetDb.mockReturnValue(state.db as unknown as ReturnType<typeof getDb>);
}

function mockSupabaseAuth(
  user: { id: string } | null,
  error: unknown = null,
): void {
  mockedCreateClient.mockResolvedValue({
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user }, error }),
    },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("getActiveProfileById", () => {
  it("retorna o perfil ativo encontrado", async () => {
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(getActiveProfileById("user-resident")).resolves.toEqual(
      residentProfile,
    );
    expect(state.db.select).toHaveBeenCalledTimes(1);
  });

  it("retorna null quando o perfil não existe ou está inativo", async () => {
    const state = createDbMock();
    state.selectResults.push([]);
    useDbMock(state);

    await expect(getActiveProfileById("user-inexistente")).resolves.toBeNull();
  });
});

describe("resolveProfileForSignIn", () => {
  it("retorna null quando o perfil não existe", async () => {
    const state = createDbMock();
    state.selectResults.push([]);
    useDbMock(state);

    await expect(resolveProfileForSignIn("user-x")).resolves.toBeNull();
    expect(state.db.update).not.toHaveBeenCalled();
  });

  it("retorna null para perfil inativo sem atualizar o status", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...residentProfile, status: "INATIVO" }]);
    useDbMock(state);

    await expect(
      resolveProfileForSignIn(residentProfile.id),
    ).resolves.toBeNull();
    expect(state.db.update).not.toHaveBeenCalled();
  });

  it("retorna o usuário de perfil ativo sem o campo status", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...adminProfile, status: "ATIVO" }]);
    useDbMock(state);

    await expect(resolveProfileForSignIn(adminProfile.id)).resolves.toEqual(
      adminProfile,
    );
    expect(state.db.update).not.toHaveBeenCalled();
  });

  it("ativa convite pendente no primeiro acesso e retorna o perfil atualizado", async () => {
    const state = createDbMock();
    state.selectResults.push([{ ...residentProfile, status: "CONVITE_PENDENTE" }]);
    state.updateResults.push([residentProfile]);
    useDbMock(state);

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
    useDbMock(state);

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
    useDbMock(state);

    await expect(
      resolveProfileForSignIn(residentProfile.id),
    ).resolves.toBeNull();
  });
});

describe("getSessionState / getCurrentUser", () => {
  it("retorna unauthenticated quando o Supabase reporta erro", async () => {
    mockSupabaseAuth(null, new Error("token inválido"));

    await expect(getSessionState()).resolves.toEqual({
      status: "unauthenticated",
    });
    expect(mockedGetDb).not.toHaveBeenCalled();
  });

  it("retorna unauthenticated quando não há usuário na sessão", async () => {
    mockSupabaseAuth(null);

    await expect(getSessionState()).resolves.toEqual({
      status: "unauthenticated",
    });
  });

  it("retorna unauthorized quando o usuário não tem perfil ativo", async () => {
    mockSupabaseAuth({ id: "user-sem-perfil" });
    const state = createDbMock();
    state.selectResults.push([]);
    useDbMock(state);

    await expect(getSessionState()).resolves.toEqual({
      status: "unauthorized",
    });
  });

  it("retorna authenticated com o perfil ativo e configura o cache privado", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(getSessionState()).resolves.toEqual({
      status: "authenticated",
      user: residentProfile,
    });
    expect(mockedCacheLife).toHaveBeenCalledWith({ stale: 30 });
  });

  it("getCurrentUser retorna o usuário autenticado ou null", async () => {
    mockSupabaseAuth({ id: adminProfile.id });
    const state = createDbMock();
    state.selectResults.push([adminProfile]);
    state.selectResults.push([]);
    useDbMock(state);

    await expect(getCurrentUser()).resolves.toEqual(adminProfile);

    mockSupabaseAuth(null);
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("getCurrentUserFresh lê o perfil ativo sem depender de cache", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(getCurrentUserFresh()).resolves.toEqual(residentProfile);
    expect(mockedCacheLife).not.toHaveBeenCalled();
  });

  it("getCurrentUserFresh retorna null para sessão sem usuário", async () => {
    mockSupabaseAuth(null);

    await expect(getCurrentUserFresh()).resolves.toBeNull();
  });
});

describe("requireAuth / requireAdmin / requireResident", () => {
  it("requireAuth retorna o usuário autenticado", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(requireAuth()).resolves.toEqual(residentProfile);
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("requireAuth redireciona sessão ausente para sign-out motivo=sessao", async () => {
    mockSupabaseAuth(null);

    await expect(requireAuth()).rejects.toThrow(
      "REDIRECT:/auth/sign-out?motivo=sessao",
    );
    expect(mockedRedirect).toHaveBeenCalledWith(
      "/auth/sign-out?motivo=sessao",
    );
  });

  it("requireAuth redireciona perfil sem autorização para motivo=acesso-negado", async () => {
    mockSupabaseAuth({ id: "user-sem-perfil" });
    const state = createDbMock();
    state.selectResults.push([]);
    useDbMock(state);

    await expect(requireAuth()).rejects.toThrow(
      "REDIRECT:/auth/sign-out?motivo=acesso-negado",
    );
    expect(mockedRedirect).toHaveBeenCalledWith(
      "/auth/sign-out?motivo=acesso-negado",
    );
  });

  it("requireAuthFresh também valida a sessão sem cache", async () => {
    mockSupabaseAuth({ id: adminProfile.id });
    const state = createDbMock();
    state.selectResults.push([adminProfile]);
    useDbMock(state);

    await expect(requireAuthFresh()).resolves.toEqual(adminProfile);

    mockSupabaseAuth(null);
    await expect(requireAuthFresh()).rejects.toThrow(
      "REDIRECT:/auth/sign-out?motivo=sessao",
    );
  });

  it("requireAdmin retorna o administrador autenticado", async () => {
    mockSupabaseAuth({ id: adminProfile.id });
    const state = createDbMock();
    state.selectResults.push([adminProfile]);
    useDbMock(state);

    await expect(requireAdmin()).resolves.toEqual(adminProfile);
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("requireAdmin redireciona morador para /painel", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/painel");
    expect(mockedRedirect).toHaveBeenCalledWith("/painel");
  });

  it("requireAdmin bloqueia FUNCIONARIO nas rotas administrativas", async () => {
    mockSupabaseAuth({ id: staffProfile.id });
    const state = createDbMock();
    state.selectResults.push([staffProfile]);
    useDbMock(state);

    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireAdminFresh redireciona morador para /painel", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(requireAdminFresh()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireAdminFresh bloqueia FUNCIONARIO", async () => {
    mockSupabaseAuth({ id: staffProfile.id });
    const state = createDbMock();
    state.selectResults.push([staffProfile]);
    useDbMock(state);

    await expect(requireAdminFresh()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireStaffOrAdmin permite ADMIN e FUNCIONARIO", async () => {
    mockSupabaseAuth({ id: staffProfile.id });
    const state = createDbMock();
    state.selectResults.push([staffProfile]);
    useDbMock(state);

    await expect(requireStaffOrAdmin()).resolves.toEqual(staffProfile);

    mockSupabaseAuth({ id: adminProfile.id });
    const adminState = createDbMock();
    adminState.selectResults.push([adminProfile]);
    useDbMock(adminState);

    await expect(requireStaffOrAdmin()).resolves.toEqual(adminProfile);
  });

  it("requireStaffOrAdmin redireciona MORADOR para /painel", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(requireStaffOrAdmin()).rejects.toThrow("REDIRECT:/painel");
  });

  it("requireStaffOrAdminFresh permite FUNCIONARIO e bloqueia MORADOR", async () => {
    mockSupabaseAuth({ id: staffProfile.id });
    const state = createDbMock();
    state.selectResults.push([staffProfile]);
    useDbMock(state);

    await expect(requireStaffOrAdminFresh()).resolves.toEqual(staffProfile);

    mockSupabaseAuth({ id: residentProfile.id });
    const residentState = createDbMock();
    residentState.selectResults.push([residentProfile]);
    useDbMock(residentState);

    await expect(requireStaffOrAdminFresh()).rejects.toThrow(
      "REDIRECT:/painel",
    );
  });

  it("requireAdminOrResident bloqueia FUNCIONARIO nas rotas financeiras", async () => {
    mockSupabaseAuth({ id: staffProfile.id });
    const state = createDbMock();
    state.selectResults.push([staffProfile]);
    useDbMock(state);

    await expect(requireAdminOrResident()).rejects.toThrow(
      "REDIRECT:/painel",
    );
  });

  it("requireAdminOrResident permite ADMIN e MORADOR", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(requireAdminOrResident()).resolves.toEqual(residentProfile);

    mockSupabaseAuth({ id: adminProfile.id });
    const adminState = createDbMock();
    adminState.selectResults.push([adminProfile]);
    useDbMock(adminState);

    await expect(requireAdminOrResident()).resolves.toEqual(adminProfile);
  });

  it("requireResident retorna o morador autenticado", async () => {
    mockSupabaseAuth({ id: residentProfile.id });
    const state = createDbMock();
    state.selectResults.push([residentProfile]);
    useDbMock(state);

    await expect(requireResident()).resolves.toEqual(residentProfile);
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("requireResident redireciona administrador para /painel", async () => {
    mockSupabaseAuth({ id: adminProfile.id });
    const state = createDbMock();
    state.selectResults.push([adminProfile]);
    useDbMock(state);

    await expect(requireResident()).rejects.toThrow("REDIRECT:/painel");
    expect(mockedRedirect).toHaveBeenCalledWith("/painel");
  });
});
