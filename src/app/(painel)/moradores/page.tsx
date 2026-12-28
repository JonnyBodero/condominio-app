import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  getResidentUnitOptions,
  getResidents,
} from "./_data-access/get-residents";
import { ResidentsContent } from "./_components/content";
import { parseResidentFilters } from "./schema";

export const metadata: Metadata = {
  title: "Moradores",
};

type ResidentsSearchParams = Record<string, string | string[] | undefined>;

export default function MoradoresPage({
  searchParams,
}: {
  searchParams: Promise<ResidentsSearchParams>;
}) {
  return (
    <Suspense fallback={<ResidentsPageSkeleton />}>
      <ResidentsPageLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function ResidentsPageLoader({
  searchParams,
}: {
  searchParams: Promise<ResidentsSearchParams>;
}) {
  await connection();
  const params = await searchParams;
  const filters = parseResidentFilters(params);
  const [residents, units] = await Promise.all([
    getResidents(filters),
    getResidentUnitOptions(),
  ]);

  return (
    <ResidentsContent residents={residents} units={units} filters={filters} />
  );
}

function ResidentsPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div
            className="h-8 w-40 animate-pulse rounded-md bg-muted"
            aria-hidden="true"
          />
          <div
            className="h-4 w-80 max-w-full animate-pulse rounded bg-muted"
            aria-hidden="true"
          />
        </div>
        <div
          className="h-9 w-40 animate-pulse rounded-md bg-muted"
          aria-hidden="true"
        />
      </div>
      <div
        className="h-16 w-full animate-pulse rounded-xl border bg-card"
        aria-hidden="true"
      />
      <div className="space-y-3 rounded-xl border bg-card p-4" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2 py-2">
            <div className="h-4 w-48 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-64 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-40 max-w-full animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando moradores…</span>
    </div>
  );
}
