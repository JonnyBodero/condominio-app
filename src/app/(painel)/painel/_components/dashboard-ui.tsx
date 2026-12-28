import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  OccurrencePriority,
  OccurrenceStatus,
} from "@/db/schema";
import {
  formatDateTime,
  formatUnitLabel,
} from "@/lib/format";
import {
  OCCURRENCE_CATEGORY_LABELS,
  OCCURRENCE_PRIORITY_LABELS,
  OCCURRENCE_STATUS_LABELS,
} from "@/lib/labels";
import { cn } from "@/lib/utils";

import type { DashboardOccurrence } from "../_data-access/get-occurrences";
import type { RecentNotice } from "../_data-access/get-notices";

const METRIC_TONE_CLASSES = {
  default: "bg-muted text-foreground",
  warning:
    "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  destructive: "bg-destructive/10 text-destructive",
} as const;

export type MetricTone = keyof typeof METRIC_TONE_CLASSES;

type MetricCardProps = {
  title: string;
  value: string;
  detail?: string;
  description?: string;
  icon: LucideIcon;
  href?: string;
  tone?: MetricTone;
};

/** Cartão de indicador numérico/financeiro; clicável quando recebe `href`. */
export function MetricCard({
  title,
  value,
  detail,
  description,
  icon: Icon,
  href,
  tone = "default",
}: MetricCardProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold tracking-tight break-words">
            {value}
          </p>
        </div>
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            METRIC_TONE_CLASSES[tone],
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      {detail ? (
        <p className="text-sm text-muted-foreground">{detail}</p>
      ) : null}
      {description ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
    </>
  );

  return (
    <Card className="gap-0 overflow-hidden py-0 transition-colors hover:border-primary/40">
      {href ? (
        <Link
          href={href}
          className="flex flex-1 flex-col gap-2.5 p-5 outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
        >
          {body}
        </Link>
      ) : (
        <div className="flex flex-1 flex-col gap-2.5 p-5">{body}</div>
      )}
    </Card>
  );
}

/** Esqueleto de carregamento de um cartão de indicador. */
export function MetricCardSkeleton({ title }: { title?: string }) {
  return (
    <Card className="gap-0 py-0" aria-busy="true">
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            {title ? (
              <p className="text-sm font-medium text-muted-foreground">
                {title}
              </p>
            ) : (
              <div
                className="h-4 w-24 animate-pulse rounded bg-muted"
                aria-hidden="true"
              />
            )}
            <div
              className="h-7 w-20 animate-pulse rounded-md bg-muted"
              aria-hidden="true"
            />
          </div>
          <div
            className="size-10 shrink-0 animate-pulse rounded-lg bg-muted"
            aria-hidden="true"
          />
        </div>
        <div
          className="h-3.5 w-32 animate-pulse rounded bg-muted"
          aria-hidden="true"
        />
        <span className="sr-only">Carregando…</span>
      </div>
    </Card>
  );
}

type DashboardListCardProps = {
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
};

/** Cartão de lista com cabeçalho e link opcional para o módulo completo. */
export function DashboardListCard({
  title,
  description,
  href,
  hrefLabel = "Ver todas",
  children,
}: DashboardListCardProps) {
  return (
    <Card className="gap-4 py-5">
      <CardHeader className="gap-1 px-5">
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {href ? (
          <CardAction>
            <Link
              href={href}
              className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {hrefLabel}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="px-5">{children}</CardContent>
    </Card>
  );
}

type DashboardListSkeletonProps = {
  title?: string;
  description?: string;
  rows?: number;
};

/** Esqueleto de carregamento de um cartão de lista. */
export function DashboardListSkeleton({
  title,
  description,
  rows = 3,
}: DashboardListSkeletonProps) {
  return (
    <Card className="gap-4 py-5" aria-busy="true">
      <CardHeader className="gap-1 px-5">
        {title ? (
          <CardTitle className="text-base">{title}</CardTitle>
        ) : (
          <div
            className="h-5 w-32 animate-pulse rounded bg-muted"
            aria-hidden="true"
          />
        )}
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="space-y-4 px-5">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="space-y-2" aria-hidden="true">
            <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        ))}
        <span className="sr-only">Carregando…</span>
      </CardContent>
    </Card>
  );
}

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: { href: string; label: string };
};

/** Estado vazio com ícone, explicação e atalho opcional. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {action ? (
        <Link
          href={action.href}
          className="mt-1 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

const BADGE_TONE_CLASSES = {
  neutral: "border-transparent bg-muted text-muted-foreground",
  info: "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  warning:
    "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  success:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  danger: "border-transparent bg-destructive/10 text-destructive",
} as const;

export type BadgeTone = keyof typeof BADGE_TONE_CLASSES;

/** Selo compacto para status/prioridade. */
export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        BADGE_TONE_CLASSES[tone],
      )}
    >
      {children}
    </span>
  );
}

export const OCCURRENCE_STATUS_TONES: Record<OccurrenceStatus, BadgeTone> = {
  ABERTA: "info",
  EM_ANDAMENTO: "warning",
  RESOLVIDA: "success",
  CANCELADA: "neutral",
};

export const OCCURRENCE_PRIORITY_TONES: Record<OccurrencePriority, BadgeTone> = {
  BAIXA: "neutral",
  MEDIA: "warning",
  ALTA: "danger",
};

export type ShortcutItem = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
};

/** Atalho de navegação em formato de cartão. */
export function ShortcutLink({
  href,
  label,
  description,
  icon: Icon,
}: ShortcutItem) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-center justify-between gap-2 text-sm font-semibold">
          {label}
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
        <span className="block text-sm text-muted-foreground">
          {description}
        </span>
      </span>
    </Link>
  );
}

type OccurrenceListProps = {
  occurrences: DashboardOccurrence[];
  empty: ReactNode;
};

/** Lista resumida de ocorrências do painel (ADMIN e MORADOR). */
export function OccurrenceList({ occurrences, empty }: OccurrenceListProps) {
  if (occurrences.length === 0) {
    return <>{empty}</>;
  }

  return (
    <ul className="divide-y">
      {occurrences.map((occurrence) => {
        const unitLabel = occurrence.unitIdentification
          ? formatUnitLabel(
              occurrence.unitBlock,
              occurrence.unitIdentification,
            )
          : "Sem unidade";

        return (
          <li
            key={occurrence.id}
            className="space-y-1.5 py-3 first:pt-0 last:pb-0"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <p className="text-sm leading-snug font-medium">
                {occurrence.title}
              </p>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <Badge tone={OCCURRENCE_PRIORITY_TONES[occurrence.priority]}>
                  Prioridade {OCCURRENCE_PRIORITY_LABELS[occurrence.priority]}
                </Badge>
                <Badge tone={OCCURRENCE_STATUS_TONES[occurrence.status]}>
                  {OCCURRENCE_STATUS_LABELS[occurrence.status]}
                </Badge>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {OCCURRENCE_CATEGORY_LABELS[occurrence.category]} • {unitLabel}
            </p>
            <p className="text-xs text-muted-foreground">
              Atualizada em {formatDateTime(occurrence.updatedAt)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Lista resumida dos avisos publicados vigentes. */
export function NoticeList({ notices }: { notices: RecentNotice[] }) {
  return (
    <ul className="divide-y">
      {notices.map((notice) => {
        const publishedDate = notice.publishedAt ?? notice.createdAt;

        return (
          <li key={notice.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
            <p className="text-sm leading-snug font-medium">{notice.title}</p>
            <p className="line-clamp-2 text-xs leading-relaxed break-words text-muted-foreground">
              {notice.content}
            </p>
            <p className="text-xs text-muted-foreground">
              Publicado em {formatDateTime(publishedDate)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Esqueleto exibido enquanto a sessão/papel do painel é carregado. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="space-y-2">
        <div
          className="h-8 w-56 max-w-full animate-pulse rounded-md bg-muted"
          aria-hidden="true"
        />
        <div
          className="h-4 w-72 max-w-full animate-pulse rounded bg-muted"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-3">
        <div
          className="h-5 w-28 animate-pulse rounded bg-muted"
          aria-hidden="true"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <MetricCardSkeleton key={index} />
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <DashboardListSkeleton rows={4} />
        <DashboardListSkeleton rows={4} />
      </div>
      <span className="sr-only">Carregando painel…</span>
    </div>
  );
}
