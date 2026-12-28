import { Badge } from "@/components/ui/badge";
import type { OccurrencePriority, OccurrenceStatus } from "@/db/schema";
import { formatUnitLabel } from "@/lib/format";
import {
  OCCURRENCE_PRIORITY_LABELS,
  OCCURRENCE_STATUS_LABELS,
} from "@/lib/labels";

export const OCCURRENCE_STATUS_BADGE_CLASSES: Record<OccurrenceStatus, string> =
  {
    ABERTA:
      "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
    EM_ANDAMENTO:
      "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    RESOLVIDA:
      "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    CANCELADA: "border-transparent bg-muted text-muted-foreground",
  };

export const OCCURRENCE_PRIORITY_BADGE_CLASSES: Record<
  OccurrencePriority,
  string
> = {
  BAIXA: "border-transparent bg-muted text-muted-foreground",
  MEDIA:
    "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  ALTA: "border-transparent bg-destructive/10 text-destructive",
};

export function OccurrenceStatusBadge({
  status,
}: {
  status: OccurrenceStatus;
}) {
  return (
    <Badge
      variant="secondary"
      className={OCCURRENCE_STATUS_BADGE_CLASSES[status]}
    >
      {OCCURRENCE_STATUS_LABELS[status]}
    </Badge>
  );
}

export function OccurrencePriorityBadge({
  priority,
}: {
  priority: OccurrencePriority;
}) {
  return (
    <Badge
      variant="secondary"
      className={OCCURRENCE_PRIORITY_BADGE_CLASSES[priority]}
    >
      {OCCURRENCE_PRIORITY_LABELS[priority]}
    </Badge>
  );
}

export function formatOccurrenceUnit(
  block: string | null | undefined,
  identification: string | null | undefined,
): string {
  if (!identification) {
    return "Sem unidade";
  }

  return formatUnitLabel(block, identification);
}
