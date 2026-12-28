import { revalidatePath } from "next/cache";

import { signInAction } from "@/app/(auth)/login/_actions/sign-in";
import { resolveProfileForSignIn, type SessionUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  resolveProfileForSignIn: jest.fn(),
}));

jest.mock("@/lib/supabase/server", () => ({
  createClient: jest.fn(),
}));

const mockedRevalidatePath = jest.mocked(revalidatePath);
const mockedCreateClient = jest.mocked(createClient);
const mockedResolveProfile = jest.mocked(resolveProfileForSignIn);

const activeProfile: SessionUser = {
  id: "user-1",
  name: "Ana Silva",
  email: "ana@example.com",
  role: "MORADOR",
};

type SupabaseMock = {
  auth: {
    signInWithPassword: jest.Mock;
    signOut: jest.Mock;
  };
};

function mockSupabase(overrides?: {
  signInResult?: { data: { user: { id: string } | null }; error: unknown };
  signOutRejects?: boolean;
}): SupabaseMock {
  const supabase: SupabaseMock = {
    auth: {
      signInWithPassword: jest.fn().mockResolvedValue(
        overrides?.signInResult ?? {
          data: { user: { id: activeProfile.id } },
          error: null,
        },
      ),
      signOut: overrides?.signOutRejects
        ? jest.fn().mockRejectedValue(new Error("signOut falhou"))
        : jest.fn().mockResolvedValue({ error: null }),
    },
  };

  mockedCreateClient.mockResolvedValue(
    supabase as unknown as Awaited<ReturnType<typeof createClient>>,
  );

  return supabase;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSupabase();
  mockedResolveProfile.mockResolvedValue(activeProfile);
});

describe("signInAction", () => {
  it("retorna erros de validação sem chamar o Supabase", async () => {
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
    expect(mockedCreateClient).not.toHaveBeenCalled();
  });

  it("retorna erro quando o client Supabase não pode ser criado", async () => {
    mockedCreateClient.mockRejectedValueOnce(new Error("sem env"));

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message: "Não foi possível entrar. Tente novamente.",
    });
  });

  it("autentica com e-mail normalizado e redireciona para /painel por padrão", async () => {
    const supabase = mockSupabase();

    await expect(
      signInAction({ email: "  Ana@Example.COM  ", password: "secret" }),
    ).resolves.toEqual({ success: true, redirectTo: "/painel" });

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "secret",
    });
    expect(mockedResolveProfile).toHaveBeenCalledWith(activeProfile.id);
    expect(mockedRevalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("retorna credenciais inválidas quando o Supabase rejeita o login", async () => {
    const supabase = mockSupabase({
      signInResult: { data: { user: null }, error: new Error("invalid") },
    });

    await expect(
      signInAction({ email: "ana@example.com", password: "errada" }),
    ).resolves.toEqual({
      success: false,
      message: "E-mail ou senha inválidos.",
    });

    expect(mockedResolveProfile).not.toHaveBeenCalled();
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(mockedRevalidatePath).not.toHaveBeenCalled();
  });

  it("encerra a sessão e bloqueia perfil inexistente ou inativo", async () => {
    const supabase = mockSupabase();
    mockedResolveProfile.mockResolvedValueOnce(null);

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message:
        "Acesso não autorizado. Seu perfil está inativo ou não foi encontrado.",
    });

    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
    expect(mockedRevalidatePath).not.toHaveBeenCalled();
  });

  it("encerra a sessão quando a validação do perfil falha", async () => {
    const supabase = mockSupabase();
    mockedResolveProfile.mockRejectedValueOnce(new Error("db fora"));

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message: "Não foi possível validar seu acesso. Tente novamente.",
    });

    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
    expect(mockedRevalidatePath).not.toHaveBeenCalled();
  });

  it("não propaga erro do signOut ao bloquear acesso", async () => {
    mockSupabase({ signOutRejects: true });
    mockedResolveProfile.mockResolvedValueOnce(null);

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message:
        "Acesso não autorizado. Seu perfil está inativo ou não foi encontrado.",
    });
  });

  it("retorna erro de conexão quando o login lança exceção", async () => {
    const supabase = mockSupabase();
    supabase.auth.signInWithPassword.mockRejectedValueOnce(
      new Error("network"),
    );

    await expect(
      signInAction({ email: "ana@example.com", password: "secret" }),
    ).resolves.toEqual({
      success: false,
      message:
        "Não foi possível entrar. Verifique sua conexão e tente novamente.",
    });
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
