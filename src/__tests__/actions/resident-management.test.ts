import { revalidatePath } from "next/cache";

import { createResidentAction } from "@/app/(painel)/moradores/_actions/create-resident";
import { deleteResidentAction } from "@/app/(painel)/moradores/_actions/delete-resident";
import { updateResidentAction } from "@/app/(painel)/moradores/_actions/update-resident";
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
  id: "admin-1",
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

function createSupabaseAdminMock(overrides?: {
  createUserResult?: { data: unknown; error: unknown };
  updateEmailResult?: { error: unknown };
  deleteUserResult?: { error: unknown };
}) {
  const authAdmin = {
    createUser: jest.fn().mockResolvedValue(
      overrides?.createUserResult ?? {
        data: { user: { id: "auth-user-1" } },
        error: null,
      },
    ),
    inviteUserByEmail: jest.fn().mockResolvedValue({
      data: { user: { id: "auth-user-1" } },
      error: null,
    }),
    updateUserById: jest.fn().mockResolvedValue(
      overrides?.updateEmailResult ?? { error: null },
    ),
    deleteUser: jest.fn().mockResolvedValue(
      overrides?.deleteUserResult ?? { error: null },
    ),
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

describe("createResidentAction", () => {
  it("cria morador ativo com senha usando email_confirm sem convite por e-mail", async () => {
    const values = jest.fn().mockResolvedValue(undefined);
    const insert = jest.fn(() => ({ values }));
    const transaction = jest.fn(async (callback: (tx: unknown) => unknown) =>
      callback({ insert }),
    );
    mockedGetDb.mockReturnValue({
      select: jest.fn(() => createSelectChain([])),
      transaction,
    } as unknown as ReturnType<typeof getDb>);
    const authAdmin = createSupabaseAdminMock();

    await expect(
      createResidentAction({
        name: "  Ana Silva ",
        email: " Ana@Example.com ",
        phone: "",
        mode: "PASSWORD",
        password: "secret123",
        links: [],
      }),
    ).resolves.toEqual({
      success: true,
      message: "Morador cadastrado com acesso ativo.",
    });

    expect(authAdmin.createUser).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "secret123",
      email_confirm: true,
      user_metadata: { name: "Ana Silva" },
    });
    expect(authAdmin.inviteUserByEmail).not.toHaveBeenCalled();
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "auth-user-1",
        email: "ana@example.com",
        role: "MORADOR",
        status: "ATIVO",
      }),
    );
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/moradores");
  });
});

describe("updateResidentAction", () => {
  it("edita o e-mail sincronizando com o Supabase Auth", async () => {
    const updatedAt = new Date("2026-03-11T12:00:00.000Z");
    const returning = jest.fn().mockResolvedValue([{ updatedAt }]);
    const where = jest.fn(() => ({ returning }));
    const set = jest.fn(() => ({ where }));
    const update = jest.fn(() => ({ set }));
    const selectResults: unknown[][] = [
      [
        {
          id: UUID,
          email: "antigo@example.com",
          updatedAt: new Date(expectedUpdatedAt),
        },
      ],
      [],
    ];
    const transaction = jest.fn(async (callback: (tx: unknown) => unknown) =>
      callback({
        select: jest.fn(() =>
          createSelectChain(selectResults.shift() ?? []),
        ),
        update,
      }),
    );
    mockedGetDb.mockReturnValue({
      transaction,
    } as unknown as ReturnType<typeof getDb>);
    const authAdmin = createSupabaseAdminMock();

    await expect(
      updateResidentAction({
        id: UUID,
        name: "Ana Silva",
        email: " Novo@Example.com ",
        phone: "",
        expectedUpdatedAt,
      }),
    ).resolves.toEqual({
      success: true,
      message: "Dados do morador atualizados com sucesso.",
      data: { updatedAt: updatedAt.toISOString() },
    });

    expect(authAdmin.updateUserById).toHaveBeenCalledWith(UUID, {
      email: "novo@example.com",
      email_confirm: true,
    });
    expect(set).toHaveBeenCalledWith({
      name: "Ana Silva",
      phone: null,
      email: "novo@example.com",
    });
  });

  it("trata erro de e-mail duplicado retornado pelo Supabase Auth", async () => {
    const transaction = jest.fn(async (callback: (tx: unknown) => unknown) =>
      callback({
        select: jest
          .fn()
          .mockReturnValueOnce(
            createSelectChain([
              {
                id: UUID,
                email: "antigo@example.com",
                updatedAt: new Date(expectedUpdatedAt),
              },
            ]),
          )
          .mockReturnValueOnce(createSelectChain([])),
      }),
    );
    mockedGetDb.mockReturnValue({
      transaction,
    } as unknown as ReturnType<typeof getDb>);
    createSupabaseAdminMock({
      updateEmailResult: {
        error: {
          code: "email_exists",
          message: "A user with this email address has already been registered",
          status: 422,
        },
      },
    });

    await expect(
      updateResidentAction({
        id: UUID,
        name: "Ana Silva",
        email: "existente@example.com",
        phone: "",
        expectedUpdatedAt,
      }),
    ).resolves.toEqual({
      success: false,
      message: "Verifique os campos informados.",
      code: "DUPLICATE",
      errors: { email: ["Já existe um morador cadastrado com este e-mail."] },
    });
  });
});

describe("deleteResidentAction", () => {
  it("bloqueia a exclusão quando há histórico e orienta desvincular e inativar", async () => {
    const deleteMock = jest.fn();
    const selectResults: unknown[][] = [
      [{ id: UUID }],
      [{ total: 1 }],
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
    const authAdmin = createSupabaseAdminMock();

    const result = await deleteResidentAction({ id: UUID });

    expect(result).toMatchObject({
      success: false,
      code: "BLOCKED",
    });
    if (!result.success) {
      expect(result.message).toContain("desvincule o morador das unidades");
      expect(result.message).toContain("inative");
    }
    expect(deleteMock).not.toHaveBeenCalled();
    expect(authAdmin.deleteUser).not.toHaveBeenCalled();
  });

  it("exclui vínculos, perfil e usuário do Auth quando não há histórico", async () => {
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
    const authAdmin = createSupabaseAdminMock();

    await expect(deleteResidentAction({ id: UUID })).resolves.toEqual({
      success: true,
      message: "Morador excluído com sucesso.",
    });

    expect(deleteMock).toHaveBeenCalledTimes(2);
    expect(authAdmin.deleteUser).toHaveBeenCalledWith(UUID);
  });
});
