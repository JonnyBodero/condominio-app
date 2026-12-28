import type { Metadata } from "next";
import { Suspense } from "react";

import { getUnits } from "./_data-access/get-units";
import { UnitsContent } from "./_components/content";
import { parseUnitFilters } from "./schema";

export const metadata: Metadata = {
  title: "Unidades",
};

type UnitsSearchParams = Record<string, string | string[] | undefined>;

export default function UnidadesPage({
  searchParams,
}: {
  searchParams: Promise<UnitsSearchParams>;
}) {
  return (
    <Suspense fallback={<UnitsPageSkeleton />}>
      <UnitsPageLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function UnitsPageLoader({
  searchParams,
}: {
  searchParams: Promise<UnitsSearchParams>;
}) {
  const params = await searchParams;
  const filters = parseUnitFilters(params);
  const units = await getUnits(filters);

  return <UnitsContent units={units} filters={filters} />;
}

function UnitsPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div
            className="h-8 w-36 animate-pulse rounded-md bg-muted"
            aria-hidden="true"
          />
          <div
            className="h-4 w-72 max-w-full animate-pulse rounded bg-muted"
            aria-hidden="true"
          />
        </div>
        <div
          className="h-9 w-36 animate-pulse rounded-md bg-muted"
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
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando unidades…</span>
    </div>
  );
}
