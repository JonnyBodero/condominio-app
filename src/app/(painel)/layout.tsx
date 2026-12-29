import Link from "next/link";
import { Building2 } from "lucide-react";
import { Suspense, type ReactNode } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { requireAuth } from "@/lib/session";

import { MainNav } from "./_components/main-nav";
import { UserMenu } from "./_components/user-menu";

/**
 * Shell autenticado do painel. A leitura da sessão acontece apenas dentro dos
 * limites `<Suspense>` do menu e da navegação, sem bloquear o conteúdo da página.
 */
export default function PainelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-muted/40">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="flex h-14 items-center justify-between gap-3">
            <Link
              href="/painel"
              aria-label="Gestão de Condomínio — ir para o painel"
              className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Building2 className="size-5" aria-hidden="true" />
              </span>
              <span className="hidden text-base font-semibold tracking-tight sm:inline">
                Gestão de Condomínio
              </span>
            </Link>

            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <ThemeToggle />
              <Suspense fallback={<UserMenuSkeleton />}>
                <UserMenuSlot />
              </Suspense>
            </div>
          </div>

          <div className="border-t">
            <Suspense fallback={<NavSkeleton />}>
              <MainNavSlot />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

async function MainNavSlot() {
  const user = await requireAuth();
  return <MainNav role={user.role} />;
}

async function UserMenuSlot() {
  const user = await requireAuth();
  return <UserMenu name={user.name} role={user.role} />;
}

function NavSkeleton() {
  return (
    <div className="flex items-center gap-1 overflow-hidden py-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="h-8 w-20 shrink-0 animate-pulse rounded-md bg-muted"
          aria-hidden="true"
        />
      ))}
      <span className="sr-only">Carregando navegação…</span>
    </div>
  );
}

function UserMenuSkeleton() {
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <span
        className="size-9 shrink-0 animate-pulse rounded-full bg-muted"
        aria-hidden="true"
      />
      <span className="flex min-w-0 flex-col gap-1.5" aria-hidden="true">
        <span className="h-3.5 w-16 animate-pulse rounded bg-muted sm:w-24" />
        <span className="h-3 w-12 animate-pulse rounded bg-muted sm:w-16" />
      </span>
      <span
        className="h-8 w-9 animate-pulse rounded-md bg-muted"
        aria-hidden="true"
      />
      <span className="sr-only">Carregando usuário…</span>
    </div>
  );
}
