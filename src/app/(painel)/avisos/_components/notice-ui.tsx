import { Badge } from "@/components/ui/badge";
import type { NoticeStatus } from "@/db/schema";

import type { NoticeSituation } from "../schema";

export const NOTICE_STATUS_LABELS: Record<NoticeStatus, string> = {
  RASCUNHO: "Rascunho",
  PUBLICADO: "Publicado",
  DESPUBLICADO: "Despublicado",
};

const NOTICE_STATUS_BADGE_CLASSES: Record<NoticeStatus, string> = {
  RASCUNHO:
    "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  PUBLICADO:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  DESPUBLICADO: "border-transparent bg-muted text-muted-foreground",
};

const EXPIRED_BADGE_CLASS =
  "border-transparent bg-destructive/10 text-destructive";

/** Exibe o status do aviso e, quando aplicável, a indicação de expirado. */
export function NoticeStatusBadges({
  status,
  situation,
}: {
  status: NoticeStatus;
  situation: NoticeSituation;
}) {
  return (
    <>
      <Badge
        variant="secondary"
        className={NOTICE_STATUS_BADGE_CLASSES[status]}
      >
        {NOTICE_STATUS_LABELS[status]}
      </Badge>
      {situation === "EXPIRADO" ? (
        <Badge variant="secondary" className={EXPIRED_BADGE_CLASS}>
          Expirado
        </Badge>
      ) : null}
    </>
  );
}
