import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { requireAdminOrResident } from "@/lib/session";

import { getFeeDetail } from "../_data-access/get-fees";
import { FeeDetailContent } from "../_components/fee-detail-content";
import { isUuid } from "../schema";

export const metadata: Metadata = {
  title: "Taxa",
};

export default function FeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<FeeDetailSkeleton />}>
      <FeeDetailPageLoader params={params} />
    </Suspense>
  );
}

async function FeeDetailPageLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAdminOrResident();
  const { id } = await params;

  if (!isUuid(id)) {
    notFound();
  }

  const detail = await getFeeDetail(id);

  if (!detail) {
    notFound();
  }

  return <FeeDetailContent detail={detail} role={user.role} />;
}

function FeeDetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div
        className="h-5 w-36 animate-pulse rounded bg-muted"
        aria-hidden="true"
      />
      <div
        className="h-64 w-full animate-pulse rounded-xl border bg-card"
        aria-hidden="true"
      />
      <div
        className="h-36 w-full animate-pulse rounded-xl border bg-card"
        aria-hidden="true"
      />
      <span className="sr-only">Carregando taxa…</span>
    </div>
  );
}
