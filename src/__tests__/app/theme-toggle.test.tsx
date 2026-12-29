import { act, fireEvent, render, screen } from "@testing-library/react";

import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_STORAGE_KEY } from "@/lib/theme";

type MediaListener = (event: MediaQueryListEvent) => void;

function installMatchMedia(initialMatches: boolean) {
  let matches = initialMatches;
  const listeners = new Set<MediaListener>();

  const matchMediaMock = jest.fn().mockImplementation((query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    onchange: null,
    addEventListener: jest.fn((_event: string, listener: MediaListener) => {
      listeners.add(listener);
    }),
    removeEventListener: jest.fn((_event: string, listener: MediaListener) => {
      listeners.delete(listener);
    }),
    addListener: jest.fn(),
    removeListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: matchMediaMock,
  });

  return {
    matchMediaMock,
    listenerCount: () => listeners.size,
    emit(nextMatches: boolean) {
      matches = nextMatches;
      act(() => {
        for (const listener of listeners) {
          listener({ matches: nextMatches } as MediaQueryListEvent);
        }
      });
    },
  };
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
  document.documentElement.style.colorScheme = "";
});

afterAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: undefined,
  });
});

describe("ThemeToggle", () => {
  it("alterna light/dark, persiste a escolha e atualiza o rótulo", () => {
    installMatchMedia(false);

    render(<ThemeToggle />);

    const button = screen.getByRole("button", {
      name: "Ativar tema escuro",
    });
    expect(document.documentElement).not.toHaveClass("dark");

    fireEvent.click(button);

    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(
      screen.getByRole("button", { name: "Ativar tema claro" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ativar tema claro" }));

    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(
      screen.getByRole("button", { name: "Ativar tema escuro" }),
    ).toBeInTheDocument();
  });

  it("reflete o tema escuro já aplicado antes da hidratação", () => {
    document.documentElement.classList.add("dark");
    document.documentElement.style.colorScheme = "dark";
    installMatchMedia(false);

    render(<ThemeToggle />);

    expect(
      screen.getByRole("button", { name: "Ativar tema claro" }),
    ).toBeInTheDocument();
  });

  it("acompanha a preferência do sistema quando não há escolha salva", () => {
    const media = installMatchMedia(false);

    render(<ThemeToggle />);
    expect(media.listenerCount()).toBe(1);

    media.emit(true);

    expect(document.documentElement).toHaveClass("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Ativar tema claro" }),
    ).toBeInTheDocument();
  });

  it("ignora mudanças do sistema quando há escolha salva", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    const media = installMatchMedia(false);

    render(<ThemeToggle />);

    media.emit(true);

    expect(document.documentElement).not.toHaveClass("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("remove o listener do sistema ao desmontar", () => {
    const media = installMatchMedia(false);

    const { unmount } = render(<ThemeToggle />);
    expect(media.listenerCount()).toBe(1);

    unmount();

    expect(media.listenerCount()).toBe(0);
  });
});
