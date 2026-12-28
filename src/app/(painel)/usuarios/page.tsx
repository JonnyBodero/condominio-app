import type { Metadata } from "next";
import { Suspense } from "react";

import { getUsers } from "./_data-access/get-users";
import { UsersContent } from "./_components/content";

export const metadata: Metadata = {
  title: "Usuários",
};

export default function UsuariosPage() {
  return (
    <Suspense fallback={<UsuariosPageSkeleton />}>
      <UsuariosPageLoader />
    </Suspense>
  );
}

async function UsuariosPageLoader() {
  const data = await getUsers();

  return (
    <UsersContent users={data.users} currentUserId={data.currentUserId} />
  );
}

function UsuariosPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div
            className="h-8 w-36 animate-pulse rounded-md bg-muted"
            aria-hidden="true"
          />
          <div
            className="h-4 w-80 max-w-full animate-pulse rounded bg-muted"
            aria-hidden="true"
          />
        </div>
        <div
          className="h-9 w-36 animate-pulse rounded-md bg-muted"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-3 rounded-xl border bg-card p-4" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="space-y-2 py-2">
            <div className="h-4 w-48 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-64 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-40 max-w-full animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando usuários…</span>
    </div>
  );
}
