import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { requireAuth } from "@/lib/session";

import { getOccurrenceDetail } from "../_data-access/get-occurrences";
import { OccurrenceDetailContent } from "../_components/occurrence-detail-content";
import { isUuid } from "../schema";

export const metadata: Metadata = {
  title: "Ocorrência",
};

export default function OccurrencePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<OccurrenceDetailSkeleton />}>
      <OccurrencePageLoader params={params} />
    </Suspense>
  );
}

async function OccurrencePageLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;

  if (!isUuid(id)) {
    notFound();
  }

  const detail = await getOccurrenceDetail(id);

  if (!detail) {
    notFound();
  }

  return <OccurrenceDetailContent detail={detail} role={user.role} />;
}

function OccurrenceDetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div
        className="h-5 w-44 animate-pulse rounded bg-muted"
        aria-hidden="true"
      />
      <div
        className="h-56 w-full animate-pulse rounded-xl border bg-card"
        aria-hidden="true"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <div
          className="h-64 w-full animate-pulse rounded-xl border bg-card"
          aria-hidden="true"
        />
        <div
          className="h-64 w-full animate-pulse rounded-xl border bg-card"
          aria-hidden="true"
        />
      </div>
      <span className="sr-only">Carregando ocorrência…</span>
    </div>
  );
}
