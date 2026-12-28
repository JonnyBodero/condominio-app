import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRouter } from "next/navigation";

import { signInAction } from "@/app/(auth)/login/_actions/sign-in";
import { LoginContent } from "@/app/(auth)/login/_components/content";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("@/app/(auth)/login/_actions/sign-in", () => ({
  signInAction: jest.fn(),
}));

const mockedUseRouter = jest.mocked(useRouter);
const mockedSignInAction = jest.mocked(signInAction);

const replace = jest.fn();
const refresh = jest.fn();

function fillCredentials(email: string, password: string): void {
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("Senha"), {
    target: { value: password },
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedUseRouter.mockReturnValue({
    replace,
    refresh,
    push: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    prefetch: jest.fn(),
  } as unknown as ReturnType<typeof useRouter>);
});

describe("LoginContent", () => {
  it("exibe a mensagem de sessão expirada para motivo=sessao", () => {
    render(<LoginContent motivo="sessao" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Sua sessão expirou. Entre novamente para continuar.",
    );
  });

  it("exibe a mensagem de acesso negado para motivo=acesso-negado", () => {
    render(<LoginContent motivo="acesso-negado" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Sua sessão foi encerrada ou seu acesso não está autorizado.",
    );
  });

  it("não exibe aviso quando não há motivo", () => {
    render(<LoginContent motivo={null} />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("valida campos obrigatórios antes de chamar a action", async () => {
    render(<LoginContent motivo={null} />);

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Informe seu e-mail")).toBeInTheDocument();
    expect(await screen.findByText("Informe sua senha")).toBeInTheDocument();
    expect(mockedSignInAction).not.toHaveBeenCalled();
  });

  it("envia credenciais e redireciona em caso de sucesso", async () => {
    mockedSignInAction.mockResolvedValue({
      success: true,
      redirectTo: "/taxas",
    });

    render(<LoginContent motivo={null} next="/taxas" />);

    fillCredentials("ana@example.com", "secret");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() =>
      expect(mockedSignInAction).toHaveBeenCalledWith({
        email: "ana@example.com",
        password: "secret",
        next: "/taxas",
      }),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/taxas"));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("exibe erro do servidor e erros por campo", async () => {
    mockedSignInAction.mockResolvedValue({
      success: false,
      message: "E-mail ou senha inválidos.",
      errors: { email: ["Informe um e-mail válido"] },
    });

    render(<LoginContent motivo={null} />);

    fillCredentials("ana@example.com", "secret");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "E-mail ou senha inválidos.",
    );
    expect(
      await screen.findByText("Informe um e-mail válido"),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("exibe erro de conexão quando a action lança exceção", async () => {
    mockedSignInAction.mockRejectedValue(new Error("network"));

    render(<LoginContent motivo={null} />);

    fillCredentials("ana@example.com", "secret");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível entrar. Verifique sua conexão e tente novamente.",
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
