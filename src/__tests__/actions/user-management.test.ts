import { revalidatePath } from "next/cache";

import { createUserAction } from "@/app/(painel)/usuarios/_actions/create-user";
import { deleteUserAction } from "@/app/(painel)/usuarios/_actions/delete-user";
import { updateUserRoleAction } from "@/app/(painel)/usuarios/_actions/update-user-role";
import { getDb } from "@/db";
import { hashPassword } from "@/lib/password";
import { requireAdminFresh } from "@/lib/session";

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  requireAdminFresh: jest.fn(),
}));

jest.mock("@/lib/password", () => ({
  hashPassword: jest.fn(),
}));

jest.mock("@/db", () => ({
  getDb: jest.fn(),
}));

const mockedGetDb = jest.mocked(getDb);
const mockedRequireAdminFresh = jest.mocked(requireAdminFresh);
const mockedHashPassword = jest.mocked(hashPassword);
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

beforeEach(() => {
  jest.clearAllMocks();
  mockedRequireAdminFresh.mockResolvedValue(adminUser);
  mockedHashPassword.mockResolvedValue("scrypt$16384$8$1$hash");
});

describe("createUserAction", () => {
  it("cria usuário FUNCIONARIO ativo com passwordHash no profiles", async () => {
    const values = jest.fn().mockResolvedValue(undefined);
    const insert = jest.fn(() => ({ values }));
    mockedGetDb.mockReturnValue({
      select: jest.fn(() => createSelectChain([])),
      insert,
    } as unknown as ReturnType<typeof getDb>);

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

    expect(mockedHashPassword).toHaveBeenCalledWith("secret123");
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Carla Lima",
        email: "carla@example.com",
        passwordHash: "scrypt$16384$8$1$hash",
        role: "FUNCIONARIO",
        status: "ATIVO",
      }),
    );
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/usuarios");
  });

  it("recusa criação por convite no modo local", async () => {
    mockedGetDb.mockReturnValue({
      select: jest.fn(() => createSelectChain([])),
    } as unknown as ReturnType<typeof getDb>);

    await expect(
      createUserAction({
        name: "Carla Lima",
        email: "carla@example.com",
        role: "FUNCIONARIO",
        mode: "INVITE",
      }),
    ).resolves.toMatchObject({
      success: false,
      code: "INVITE_FAILED",
      message: expect.stringContaining("não está configurado no modo local"),
    });
    expect(mockedHashPassword).not.toHaveBeenCalled();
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

    await expect(deleteUserAction({ id: UUID })).resolves.toMatchObject({
      success: false,
      code: "BLOCKED",
    });
    expect(deleteMock).not.toHaveBeenCalled();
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

  it("exclui sessões, vínculos e perfil quando não há histórico", async () => {
    const deleteWhere = jest.fn().mockResolvedValue(undefined);
    const deleteMock = jest.fn(() => ({ where: deleteWhere }));
    const selectResults: unknown[][] = [
      [{ id: UUID }],
      [{ total: 0 }],
      [{ total: 0 }],
      [{ total: 0 }],
      [{ total: 0 }],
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

    await expect(deleteUserAction({ id: UUID })).resolves.toEqual({
      success: true,
      message: "Usuário excluído com sucesso.",
    });
    expect(deleteMock).toHaveBeenCalledTimes(3);
    expect(deleteWhere).toHaveBeenCalledTimes(3);
  });
});
