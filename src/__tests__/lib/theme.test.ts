import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "@/lib/theme";

function installMatchMedia(matches: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

function runInitScript(): void {
  new Function(THEME_INIT_SCRIPT)();
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
  document.documentElement.style.colorScheme = "";
});

afterAll(() => {
  // Devolve o ambiente original do jsdom para as demais suítes.
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: undefined,
  });
});

describe("THEME_INIT_SCRIPT", () => {
  it("aplica o tema escuro salvo", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    installMatchMedia(false);

    runInitScript();

    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("mantém o tema claro salvo mesmo com o sistema escuro", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    installMatchMedia(true);

    runInitScript();

    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("usa a preferência do sistema quando não há preferência salva", () => {
    installMatchMedia(true);

    runInitScript();

    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("usa o tema claro quando o sistema não pede escuro", () => {
    installMatchMedia(false);

    runInitScript();

    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("não quebra quando o armazenamento local está indisponível", () => {
    installMatchMedia(true);
    const getItemSpy = jest
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("armazenamento bloqueado");
      });

    expect(() => runInitScript()).not.toThrow();
    expect(document.documentElement).not.toHaveClass("dark");

    getItemSpy.mockRestore();
  });
});
