import type { Metadata } from "next";
import { Suspense } from "react";

import { requireAdminOrResident } from "@/lib/session";

import {
  getAdminFeeCompetenceOptions,
  getAdminFees,
  getAdminFeeUnitOptions,
  getResidentFees,
  getResidentFeeUnitOptions,
} from "./_data-access/get-fees";
import { AdminFeesContent, ResidentFeesContent } from "./_components/content";
import { parseAdminFeeFilters, parseResidentFeeFilters } from "./schema";

export const metadata: Metadata = {
  title: "Taxas",
};

type FeesSearchParams = Record<string, string | string[] | undefined>;

export default function TaxasPage({
  searchParams,
}: {
  searchParams: Promise<FeesSearchParams>;
}) {
  return (
    <Suspense fallback={<FeesPageSkeleton />}>
      <FeesPageLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function FeesPageLoader({
  searchParams,
}: {
  searchParams: Promise<FeesSearchParams>;
}) {
  const user = await requireAdminOrResident();
  const params = await searchParams;

  if (user.role === "ADMIN") {
    const filters = parseAdminFeeFilters(params);
    const [result, units, competences] = await Promise.all([
      getAdminFees(filters),
      getAdminFeeUnitOptions(),
      getAdminFeeCompetenceOptions(),
    ]);

    return (
      <AdminFeesContent
        fees={result.fees}
        totals={result.totals}
        filters={filters}
        units={units}
        competences={competences}
      />
    );
  }

  const filters = parseResidentFeeFilters(params);
  const [result, units] = await Promise.all([
    getResidentFees(filters),
    getResidentFeeUnitOptions(),
  ]);

  return (
    <ResidentFeesContent
      fees={result.fees}
      totals={result.totals}
      filters={filters}
      units={units}
    />
  );
}

function FeesPageSkeleton() {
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
          className="h-9 w-56 animate-pulse rounded-md bg-muted"
          aria-hidden="true"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-xl border bg-card"
          />
        ))}
      </div>
      <div
        className="h-28 w-full animate-pulse rounded-xl border bg-card"
        aria-hidden="true"
      />
      <div className="space-y-3 rounded-xl border bg-card p-4" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2 py-2">
            <div className="h-4 w-64 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-80 max-w-full animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando taxas…</span>
    </div>
  );
}
