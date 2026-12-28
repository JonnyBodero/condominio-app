import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getSessionState } from "@/lib/session";

import { LoginContent } from "./_components/content";

export const metadata: Metadata = {
  title: "Entrar",
};

type LoginSearchParams = Record<string, string | string[] | undefined>;

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center bg-muted/40 p-4">
      <Suspense fallback={<LoginCardSkeleton />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const [state, params] = await Promise.all([getSessionState(), searchParams]);

  if (state.status === "authenticated") {
    redirect("/painel");
  }

  if (state.status === "unauthorized") {
    redirect("/auth/sign-out?motivo=acesso-negado");
  }

  const motivo = typeof params.motivo === "string" ? params.motivo : null;
  const next = typeof params.next === "string" ? params.next : undefined;

  return <LoginContent motivo={motivo} next={next} />;
}

function LoginCardSkeleton() {
  return (
    <div
      className="h-[26rem] w-full max-w-md animate-pulse rounded-xl border bg-card"
      aria-hidden="true"
    />
  );
}
