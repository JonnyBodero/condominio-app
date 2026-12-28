import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardContent } from "./_components/content";
import { DashboardSkeleton } from "./_components/dashboard-ui";

export const metadata: Metadata = {
  title: "Painel",
};

export default function PainelPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
