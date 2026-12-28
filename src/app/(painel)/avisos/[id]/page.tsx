import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { requireAuth } from "@/lib/session";

import { getNoticeById } from "../_data-access/get-notices";
import { NoticeDetailView } from "../_components/notice-detail";
import { isUuid } from "../schema";

export const metadata: Metadata = {
  title: "Aviso",
};

export default function NoticePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<NoticeDetailSkeleton />}>
      <NoticePageLoader params={params} />
    </Suspense>
  );
}

async function NoticePageLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;

  if (!isUuid(id)) {
    notFound();
  }

  const notice = await getNoticeById(id);

  if (!notice) {
    notFound();
  }

  return <NoticeDetailView notice={notice} role={user.role} />;
}

function NoticeDetailSkeleton() {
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
      <span className="sr-only">Carregando aviso…</span>
    </div>
  );
}
