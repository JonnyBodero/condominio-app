"use client";

import { ArrowLeft, Ban, Building2, History, User } from "lucide-react";
import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UserRole } from "@/db/schema";
import { formatDateTime } from "@/lib/format";
import { isStaffRole } from "@/lib/roles";
import {
  OCCURRENCE_CATEGORY_LABELS,
  OCCURRENCE_STATUS_LABELS,
  ROLE_LABELS,
} from "@/lib/labels";

import type { OccurrenceDetailData } from "../schema";
import {
  OccurrenceCommentForm,
  OccurrencePriorityControl,
  OccurrenceStatusControl,
  ResidentCancelOccurrenceControl,
} from "./occurrence-detail-controls";
import {
  formatOccurrenceUnit,
  OccurrencePriorityBadge,
  OccurrenceStatusBadge,
} from "./occurrence-ui";

type OccurrenceDetailContentProps = {
  detail: OccurrenceDetailData;
  role: UserRole;
};

/** Detalhe da ocorrência com dados, histórico, comentários e ações por papel. */
export function OccurrenceDetailContent({
  detail,
  role,
}: OccurrenceDetailContentProps) {
  const { occurrence, history, comments } = detail;
  const isCanceled = occurrence.status === "CANCELADA";
  const unitLabel = formatOccurrenceUnit(
    occurrence.unitBlock,
    occurrence.unitIdentification,
  );

  return (
    <div className="space-y-6">
      <Link
        href="/ocorrencias"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar para ocorrências
      </Link>

      <Card className="gap-0 py-0">
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                {occurrence.title}
              </h1>
              <OccurrenceStatusBadge status={occurrence.status} />
              <OccurrencePriorityBadge priority={occurrence.priority} />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4" aria-hidden="true" />
                {unitLabel}
                {occurrence.unitStatus === "INATIVA" ? " (inativa)" : ""}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <User className="size-4" aria-hidden="true" />
                {occurrence.authorName} (
                {ROLE_LABELS[occurrence.authorRole]})
              </span>
              <span>{OCCURRENCE_CATEGORY_LABELS[occurrence.category]}</span>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                Aberta em {formatDateTime(new Date(occurrence.createdAt))}
              </span>
              <span>
                Última atualização em{" "}
                {formatDateTime(new Date(occurrence.updatedAt))}
              </span>
            </div>
          </div>

          <div className="border-t pt-4">
            <p className="text-base leading-relaxed break-words whitespace-pre-wrap">
              {occurrence.description}
            </p>
          </div>

          {role === "MORADOR" && occurrence.status === "ABERTA" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="text-sm text-muted-foreground">
                Enquanto a ocorrência está Aberta, você pode cancelá-la.
              </p>
              <ResidentCancelOccurrenceControl occurrence={occurrence} />
            </div>
          ) : null}
        </CardContent>
      </Card>

      {isCanceled ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          <Ban className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            Esta ocorrência está cancelada e em modo somente leitura. O
            histórico e os comentários continuam disponíveis para consulta, mas
            não é possível comentar nem alterar dados.
          </p>
        </div>
      ) : null}

      {isStaffRole(role) && !isCanceled ? (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-5 py-4 sm:px-6">
            <CardTitle className="text-base">Gestão da ocorrência</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 p-5 sm:p-6 lg:grid-cols-2">
            <OccurrencePriorityControl occurrence={occurrence} />
            <OccurrenceStatusControl occurrence={occurrence} />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-5 py-4 sm:px-6">
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="size-4" aria-hidden="true" />
              Histórico
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma alteração de status registrada.
              </p>
            ) : (
              <ol className="space-y-5">
                {history.map((item) => (
                  <li key={item.id} className="relative border-l-2 pl-4">
                    <span
                      className="absolute top-1.5 -left-[5px] size-2 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="text-sm font-medium">
                        {item.fromStatus === null
                          ? "Ocorrência aberta"
                          : `${OCCURRENCE_STATUS_LABELS[item.fromStatus]} → ${OCCURRENCE_STATUS_LABELS[item.toStatus]}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.changedByName} (
                        {ROLE_LABELS[item.changedByRole]}) ·{" "}
                        {formatDateTime(new Date(item.createdAt))}
                      </p>
                      {item.note ? (
                        <p className="mt-1.5 rounded-md bg-muted/50 px-3 py-2 text-sm break-words whitespace-pre-wrap">
                          {item.note}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-5 py-4 sm:px-6">
            <CardTitle className="text-base">Comentários</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5 sm:p-6">
            {comments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum comentário ainda.
                {!isCanceled
                  ? " Use o campo abaixo para iniciar a conversa."
                  : ""}
              </p>
            ) : (
              <ul className="space-y-3">
                {comments.map((comment) => (
                  <li key={comment.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                      <p className="text-sm font-medium">
                        {comment.authorName}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({ROLE_LABELS[comment.authorRole]})
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(new Date(comment.createdAt))}
                      </p>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
                      {comment.content}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {!isCanceled ? (
              <div className="border-t pt-4">
                <OccurrenceCommentForm occurrence={occurrence} />
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
