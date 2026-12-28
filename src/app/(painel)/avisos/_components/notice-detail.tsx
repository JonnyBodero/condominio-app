import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import type { UserRole } from "@/db/schema";
import { formatDateTime } from "@/lib/format";
import { isStaffRole } from "@/lib/roles";

import type { NoticeDetail } from "../schema";
import { NoticeStatusBadges } from "./notice-ui";

type NoticeDetailViewProps = {
  notice: NoticeDetail;
  role: UserRole;
};

/** Leitura completa de um aviso. */
export function NoticeDetailView({ notice, role }: NoticeDetailViewProps) {
  return (
    <div className="space-y-6">
      <Link
        href="/avisos"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar para avisos
      </Link>

      <Card className="gap-0 py-0">
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                {notice.title}
              </h1>
              {isStaffRole(role) ? (
                <NoticeStatusBadges
                  status={notice.status}
                  situation={notice.situation}
                />
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span>
                {notice.publishedAt
                  ? `Publicado em ${formatDateTime(new Date(notice.publishedAt))}`
                  : "Não publicado"}
              </span>
              <span>
                {notice.expiresAt
                  ? `Válido até ${formatDateTime(new Date(notice.expiresAt))}`
                  : "Sem validade"}
              </span>
              <span>Por {notice.authorName}</span>
            </div>
          </div>

          <div className="border-t pt-4">
            <p className="text-base leading-relaxed break-words whitespace-pre-wrap">
              {notice.content}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
