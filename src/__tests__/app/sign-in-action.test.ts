import { revalidatePath } from "next/cache";

import { signInAction } from "@/app/(auth)/login/_actions/sign-in";
import { getDb } from "@/db";
import { verifyPassword } from "@/lib/password";
import { createUserSession } from "@/lib/session-create";

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/db", () => ({
  getDb: jest.fn(),
}));

jest.mock("@/lib/password", () => ({
  verifyPassword: jest.fn(),
}));

jest.mock("@/lib/session-create", () => ({
  createUserSession: jest.fn(),
}));

const mockedRevalidatePath = jest.mocked(revalidatePath);
const mockedGetDb = jest.mocked(getDb);
const mockedVerifyPassword = jest.mocked(verifyPassword);
const mockedCreateUserSession = jest.mocked(createUserSession);

const ACTIVE_PROFILE = {
  id: "user-1",
  passwordHash: "scrypt$16384$8$1$hash",
  status: "ATIVO",
};

function extractParamValue(chunk: unknown): unknown {
  if (chunk && typeof chunk === "object" && "value" in chunk) {
    return (chunk as { value: unknown }).value;
  }
  return chunk && typeof chunk === "object" ? "[obj]" : chunk;
}

function mockProfile(
  row: {
    id: string;
    passwordHash: string | null;
    status: string;
  } | null = ACTIVE_PROFILE,
) {
  const limit = jest.fn().mockResolvedValue(row ? [row] : []);
  const where = jest.fn((...args: unknown[]) => {
    void args;
    return { limit };
  });
  const select = jest.fn(() => ({ from: jest.fn(() => ({ where })) }));

  mockedGetDb.mockReturnValue({
    select,
  } as unknown as ReturnType<typeof getDb>);

  return { select, where, limit };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile();
  mockedVerifyPassword.mockResolvedValue(true);
  mockedCreateUserSession.mockResolvedValue(undefined);
});

describe("signInAction", () => {
  it("retorna erros de validação sem consultar o banco", async () => {
    await expect(
      signInAction({ email: "invalido", password: "" }),
    ).resolves.toEqual({
      success: false,
      message: "Verifique os campos informados.",
      errors: {
        email: ["Informe um e-mail válido"],
        password: ["Informe sua senha"],
      },
    });
    expect(mockedGetDb).not.toHaveBeenCalled();
    expect(mockedVerifyPassword).not.toHaveBeenCalled();
    expect(mockedCreateUserSession).not.toHaveBeenCalled();
  });

  it("autentica com e-mail normalizado, cria sessão local e redireciona para /painel", async () => {
    const { where } = mockProfile();

    await expect(
      signInAction({ email: "  Ana@Example.COM  ", password: "secret" }),
    ).resolves.toEqual({ success: true, redirectTo: "/painel" });

    expect(where).toHaveBeenCalledTimes(1);
    const condition = where.mock.calls[0][0] as { queryChunks: unknown[] };
    expect(JSON.stringify(condition.queryChunks.map(extractParamValue))).toContain(
      "ana@example.com",
    );
    expect(mockedVerifyPassword).toHaveBeenCalledWith(
      "secret",
      ACTIVE_PROFILE.passwordHash,
    );
    expect(mockedCreateUserSession).toHaveBeenCalledWith(ACTIVE_PROFILE.id);
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("retorna credenciais inválidas quando a senha não confere", async () => {
    mockedVerifyPassword.mockResolvedValueOnce(false);

    await expect(
      signInAction({ email: "ana@example.com", password: "errada" }),
    ).resolves.toEqual({
      success: false,
      message: "E-mail ou senha inválidos.",
    });

    expect(mockedCreateUserSession).not.toHaveBeenCalled();
    expect(mockedRevalidatePath).not.toHaveBeenCalled();
  });

  it("retorna credenciais inválidas quando o perfil não existe ou não tem senha", async () => {
    mockProfile(null);

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message: "E-mail ou senha inválidos.",
    });

    expect(mockedVerifyPassword).toHaveBeenCalledWith("secret", undefined);
    expect(mockedCreateUserSession).not.toHaveBeenCalled();
  });

  it("bloqueia perfil inativo mesmo com senha correta", async () => {
    mockProfile({ ...ACTIVE_PROFILE, status: "INATIVO" });

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message:
        "Acesso não autorizado. Seu perfil está inativo ou não foi encontrado.",
    });

    expect(mockedCreateUserSession).not.toHaveBeenCalled();
    expect(mockedRevalidatePath).not.toHaveBeenCalled();
  });

  it("retorna erro de conexão quando a consulta ao banco falha", async () => {
    mockedGetDb.mockImplementationOnce(() => {
      throw new Error("db fora");
    });

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message:
        "Não foi possível entrar. Verifique sua conexão e tente novamente.",
    });
  });

  it("retorna erro quando a criação da sessão falha", async () => {
    mockedCreateUserSession.mockRejectedValueOnce(new Error("insert falhou"));

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message: "Não foi possível entrar. Tente novamente.",
    });
    expect(mockedRevalidatePath).not.toHaveBeenCalled();
  });

  it("preserva caminho interno seguro em next", async () => {
    await expect(
      signInAction({
        email: "ana@example.com",
        password: "secret",
        next: "/taxas?status=PENDENTE",
      }),
    ).resolves.toEqual({
      success: true,
      redirectTo: "/taxas?status=PENDENTE",
    });
  });

  it.each([
    undefined,
    "",
    "/",
    "/login",
    "/login?motivo=sessao",
    "/login/",
    "/auth",
    "/auth/sign-out",
    "//evil.com",
    "https://evil.com",
    "/\\evil.com",
    "/taxas\n/x",
    `/${"a".repeat(500)}`,
  ])("descarta next inseguro ou inválido: %s", async (next) => {
    await expect(
      signInAction({
        email: "ana@example.com",
        password: "secret",
        next,
      }),
    ).resolves.toEqual({ success: true, redirectTo: "/painel" });
  });
});
