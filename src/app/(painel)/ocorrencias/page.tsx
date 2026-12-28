import type { Metadata } from "next";
import { Suspense } from "react";

import { requireAuth } from "@/lib/session";

import {
  getAdminOccurrenceUnitOptions,
  getOccurrencesForAdmin,
  getOccurrencesForResident,
  getResidentOccurrenceUnitOptions,
} from "./_data-access/get-occurrences";
import {
  AdminOccurrencesContent,
  ResidentOccurrencesContent,
} from "./_components/content";
import {
  parseAdminOccurrenceFilters,
  parseResidentOccurrenceFilters,
} from "./schema";

export const metadata: Metadata = {
  title: "Ocorrências",
};

type OccurrencesSearchParams = Record<string, string | string[] | undefined>;

export default function OcorrenciasPage({
  searchParams,
}: {
  searchParams: Promise<OccurrencesSearchParams>;
}) {
  return (
    <Suspense fallback={<OccurrencesPageSkeleton />}>
      <OccurrencesPageLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function OccurrencesPageLoader({
  searchParams,
}: {
  searchParams: Promise<OccurrencesSearchParams>;
}) {
  const user = await requireAuth();
  const params = await searchParams;

  if (user.role === "MORADOR") {
    const filters = parseResidentOccurrenceFilters(params);
    const [occurrences, unitOptions] = await Promise.all([
      getOccurrencesForResident(filters),
      getResidentOccurrenceUnitOptions(),
    ]);

    return (
      <ResidentOccurrencesContent
        occurrences={occurrences}
        filters={filters}
        unitOptions={unitOptions}
      />
    );
  }

  const filters = parseAdminOccurrenceFilters(params);
  const [occurrences, units] = await Promise.all([
    getOccurrencesForAdmin(filters),
    getAdminOccurrenceUnitOptions(),
  ]);

  return (
    <AdminOccurrencesContent
      occurrences={occurrences}
      filters={filters}
      units={units}
    />
  );
}

function OccurrencesPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div
            className="h-8 w-44 animate-pulse rounded-md bg-muted"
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
            <div className="h-4 w-56 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-72 max-w-full animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando ocorrências…</span>
    </div>
  );
}
