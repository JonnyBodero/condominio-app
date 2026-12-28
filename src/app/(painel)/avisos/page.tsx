import type { Metadata } from "next";
import { Suspense } from "react";

import { requireAuth } from "@/lib/session";

import {
  getNoticesForAdmin,
  getPublishedNoticesForResident,
} from "./_data-access/get-notices";
import {
  AdminNoticesContent,
  ResidentNoticesContent,
} from "./_components/content";
import { parseNoticeFilters } from "./schema";

export const metadata: Metadata = {
  title: "Avisos",
};

type NoticesSearchParams = Record<string, string | string[] | undefined>;

export default function AvisosPage({
  searchParams,
}: {
  searchParams: Promise<NoticesSearchParams>;
}) {
  return (
    <Suspense fallback={<NoticesPageSkeleton />}>
      <NoticesPageLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function NoticesPageLoader({
  searchParams,
}: {
  searchParams: Promise<NoticesSearchParams>;
}) {
  const user = await requireAuth();
  const params = await searchParams;

  if (user.role === "ADMIN") {
    const filters = parseNoticeFilters(params);
    const notices = await getNoticesForAdmin(filters);

    return <AdminNoticesContent notices={notices} filters={filters} />;
  }

  const notices = await getPublishedNoticesForResident();

  return <ResidentNoticesContent notices={notices} />;
}

function NoticesPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div
            className="h-8 w-32 animate-pulse rounded-md bg-muted"
            aria-hidden="true"
          />
          <div
            className="h-4 w-80 max-w-full animate-pulse rounded bg-muted"
            aria-hidden="true"
          />
        </div>
        <div
          className="h-9 w-32 animate-pulse rounded-md bg-muted"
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
      <span className="sr-only">Carregando avisos…</span>
    </div>
  );
}
