import { revalidatePath } from "next/cache";

import { createUserAction } from "@/app/(painel)/usuarios/_actions/create-user";
import { deleteUserAction } from "@/app/(painel)/usuarios/_actions/delete-user";
import { updateUserRoleAction } from "@/app/(painel)/usuarios/_actions/update-user-role";
import { getDb } from "@/db";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  requireAdminFresh: jest.fn(),
}));

jest.mock("@/lib/supabase/admin", () => ({
  createAdminClient: jest.fn(),
}));

jest.mock("@/db", () => ({
  getDb: jest.fn(),
}));

const mockedGetDb = jest.mocked(getDb);
const mockedRequireAdminFresh = jest.mocked(requireAdminFresh);
const mockedCreateAdminClient = jest.mocked(createAdminClient);
const mockedRevalidatePath = jest.mocked(revalidatePath);

const UUID = "3f2b0c9e-6c1d-4a4e-9a2b-1c2d3e4f5a6b";
const expectedUpdatedAt = "2026-03-10T12:00:00.000Z";
const adminUser = {
  id: "9a8b7c6d-5e4f-4a3b-8c2d-1e0f1a2b3c4d",
  name: "Admin",
  email: "admin@example.com",
  role: "ADMIN" as const,
};

function createSelectChain(result: unknown[]) {
  const promise = Promise.resolve(result);
  const chain: Record<string, unknown> = {};

  chain.from = jest.fn(() => chain);
  chain.where = jest.fn(() => chain);
  chain.limit = jest.fn(() => chain);
  chain.for = jest.fn(() => chain);
  chain.then = (
    resolve: (value: unknown[]) => unknown,
    reject?: (reason: unknown) => unknown,
  ) => promise.then(resolve, reject);

  return chain;
}

function mockSupabaseAdmin() {
  const authAdmin = {
    createUser: jest.fn().mockResolvedValue({
      data: { user: { id: "auth-user-1" } },
      error: null,
    }),
    inviteUserByEmail: jest.fn(),
    deleteUser: jest.fn().mockResolvedValue({ error: null }),
  };

  mockedCreateAdminClient.mockReturnValue({
    auth: { admin: authAdmin },
  } as unknown as ReturnType<typeof createAdminClient>);

  return authAdmin;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedRequireAdminFresh.mockResolvedValue(adminUser);
});

describe("createUserAction", () => {
  it("cria usuário FUNCIONARIO ativo com senha e email_confirm", async () => {
    const values = jest.fn().mockResolvedValue(undefined);
    const insert = jest.fn(() => ({ values }));
    mockedGetDb.mockReturnValue({
      select: jest.fn(() => createSelectChain([])),
      insert,
    } as unknown as ReturnType<typeof getDb>);
    const authAdmin = mockSupabaseAdmin();

    await expect(
      createUserAction({
        name: "  Carla Lima ",
        email: " Carla@Example.com ",
        role: "FUNCIONARIO",
        mode: "PASSWORD",
        password: "secret123",
      }),
    ).resolves.toEqual({
      success: true,
      message: "Usuário criado com acesso ativo.",
    });

    expect(authAdmin.createUser).toHaveBeenCalledWith({
      email: "carla@example.com",
      password: "secret123",
      email_confirm: true,
      user_metadata: { name: "Carla Lima" },
    });
    expect(authAdmin.inviteUserByEmail).not.toHaveBeenCalled();
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "auth-user-1",
        name: "Carla Lima",
        email: "carla@example.com",
        role: "FUNCIONARIO",
        status: "ATIVO",
      }),
    );
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/usuarios");
  });
});

describe("updateUserRoleAction", () => {
  it("impede o administrador de alterar o próprio papel", async () => {
    await expect(
      updateUserRoleAction({
        id: adminUser.id,
        role: "MORADOR",
        expectedUpdatedAt,
      }),
    ).resolves.toEqual({
      success: false,
      message: "Você não pode executar esta ação no seu próprio usuário.",
      code: "FORBIDDEN",
    });
    expect(mockedGetDb).not.toHaveBeenCalled();
  });

  it("altera o papel de outro usuário", async () => {
    const updatedAt = new Date("2026-03-11T12:00:00.000Z");
    const returning = jest.fn().mockResolvedValue([{ updatedAt }]);
    const where = jest.fn(() => ({ returning }));
    const set = jest.fn(() => ({ where }));
    const update = jest.fn(() => ({ set }));
    const transaction = jest.fn(async (callback: (tx: unknown) => unknown) =>
      callback({
        select: jest.fn(() =>
          createSelectChain([
            {
              id: UUID,
              role: "MORADOR",
              updatedAt: new Date(expectedUpdatedAt),
            },
          ]),
        ),
        update,
      }),
    );
    mockedGetDb.mockReturnValue({
      transaction,
    } as unknown as ReturnType<typeof getDb>);

    await expect(
      updateUserRoleAction({
        id: UUID,
        role: "ADMIN",
        expectedUpdatedAt,
      }),
    ).resolves.toEqual({
      success: true,
      message: "Papel do usuário atualizado com sucesso.",
      data: { updatedAt: updatedAt.toISOString() },
    });
    expect(set).toHaveBeenCalledWith({ role: "ADMIN" });
  });
});

describe("deleteUserAction", () => {
  it("bloqueia a exclusão de usuário com histórico", async () => {
    const deleteMock = jest.fn();
    const selectResults: unknown[][] = [
      [{ id: UUID }],
      [{ total: 0 }],
      [{ total: 0 }],
      [{ total: 0 }],
      [{ total: 1 }],
      [{ total: 0 }],
    ];
    const transaction = jest.fn(async (callback: (tx: unknown) => unknown) =>
      callback({
        select: jest.fn(() =>
          createSelectChain(selectResults.shift() ?? []),
        ),
        delete: deleteMock,
      }),
    );
    mockedGetDb.mockReturnValue({
      transaction,
    } as unknown as ReturnType<typeof getDb>);
    const authAdmin = mockSupabaseAdmin();

    await expect(deleteUserAction({ id: UUID })).resolves.toMatchObject({
      success: false,
      code: "BLOCKED",
    });
    expect(deleteMock).not.toHaveBeenCalled();
    expect(authAdmin.deleteUser).not.toHaveBeenCalled();
  });

  it("impede o administrador de excluir o próprio usuário", async () => {
    await expect(
      deleteUserAction({ id: adminUser.id }),
    ).resolves.toMatchObject({
      success: false,
      code: "FORBIDDEN",
    });
    expect(mockedGetDb).not.toHaveBeenCalled();
  });
});
