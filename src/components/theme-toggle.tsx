"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

function getCurrentTheme(): Theme {
  if (typeof document === "undefined") {
    return "light";
  }

  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

const listeners = new Set<() => void>();
let systemMediaQuery: MediaQueryList | null = null;
let systemMediaQueryHandler: ((event: MediaQueryListEvent) => void) | null =
  null;

function notifyThemeChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function applyTheme(theme: Theme, persist: boolean): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;

  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Armazenamento indisponível (modo privado/cookies bloqueados).
    }
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  if (
    listeners.size === 1 &&
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    systemMediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    systemMediaQueryHandler = (event: MediaQueryListEvent) => {
      let hasSavedPreference = false;

      try {
        hasSavedPreference =
          window.localStorage.getItem(THEME_STORAGE_KEY) !== null;
      } catch {
        hasSavedPreference = false;
      }

      if (hasSavedPreference) {
        return;
      }

      applyTheme(event.matches ? "dark" : "light", false);
      notifyThemeChange();
    };
    systemMediaQuery.addEventListener("change", systemMediaQueryHandler);
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0 && systemMediaQuery && systemMediaQueryHandler) {
      systemMediaQuery.removeEventListener("change", systemMediaQueryHandler);
      systemMediaQuery = null;
      systemMediaQueryHandler = null;
    }
  };
}

function getServerTheme(): Theme {
  return "light";
}

/** Botão compacto para alternar entre tema claro e escuro. */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getCurrentTheme, getServerTheme);

  function handleToggle() {
    const nextTheme: Theme = getCurrentTheme() === "dark" ? "light" : "dark";
    applyTheme(nextTheme, true);
    notifyThemeChange();
  }

  const label =
    theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className="shrink-0"
    >
      <Sun className="size-4 dark:hidden" aria-hidden="true" />
      <Moon className="hidden size-4 dark:block" aria-hidden="true" />
    </Button>
  );
}
