import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";

import { MainNav } from "@/app/(painel)/_components/main-nav";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

const mockedUsePathname = jest.mocked(usePathname);

beforeEach(() => {
  mockedUsePathname.mockReturnValue("/painel");
});

describe("MainNav", () => {
  it("exibe Usuários e gestão completa apenas para ADMIN", () => {
    render(<MainNav role="ADMIN" />);

    expect(screen.getByRole("link", { name: "Usuários" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Moradores" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Unidades" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Taxas" })).toBeInTheDocument();
  });

  it("limita FUNCIONARIO a Painel, Avisos e Ocorrências", () => {
    render(<MainNav role="FUNCIONARIO" />);

    expect(screen.getByRole("link", { name: "Painel" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Avisos" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ocorrências" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Usuários" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Moradores" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Unidades" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Taxas" }),
    ).not.toBeInTheDocument();
  });

  it("mantém Taxas para MORADOR sem acesso administrativo", () => {
    render(<MainNav role="MORADOR" />);

    expect(screen.getByRole("link", { name: "Taxas" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Usuários" }),
    ).not.toBeInTheDocument();
  });
});
