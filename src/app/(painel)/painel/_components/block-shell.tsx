import { Suspense, type ReactNode } from "react";

import { BlockErrorBoundary } from "./block-error-boundary";
import { DashboardListSkeleton, MetricCardSkeleton } from "./dashboard-ui";

type MetricBlockProps = {
  title: string;
  errorMessage?: string;
  children: ReactNode;
};

/**
 * Bloco de indicador com carregamento e erro independentes: o fallback de
 * `<Suspense>` mantém o título visível e o limite de erro oferece nova tentativa.
 */
export function MetricBlock({ title, errorMessage, children }: MetricBlockProps) {
  return (
    <BlockErrorBoundary title={title} message={errorMessage}>
      <Suspense fallback={<MetricCardSkeleton title={title} />}>
        {children}
      </Suspense>
    </BlockErrorBoundary>
  );
}

type ListBlockProps = {
  title: string;
  description?: string;
  errorMessage?: string;
  skeletonRows?: number;
  children: ReactNode;
};

/** Bloco de lista com carregamento e erro independentes. */
export function ListBlock({
  title,
  description,
  errorMessage,
  skeletonRows,
  children,
}: ListBlockProps) {
  return (
    <BlockErrorBoundary title={title} message={errorMessage}>
      <Suspense
        fallback={
          <DashboardListSkeleton
            title={title}
            description={description}
            rows={skeletonRows}
          />
        }
      >
        {children}
      </Suspense>
    </BlockErrorBoundary>
  );
}
