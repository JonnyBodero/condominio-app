import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  Eye,
  Pencil,
  RotateCcw,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { UnitStatus } from "@/db/schema";
import { formatCurrency, formatUnitLabel } from "@/lib/format";
import { FEE_SITUATION_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

import {
  formatCompetenceLabel,
  type FeeListItem,
  type FeeSituation,
  type FeeUnitOption,
} from "../schema";

export const FEE_SITUATION_BADGE_CLASSES: Record<FeeSituation, string> = {
  PENDENTE:
    "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  VENCIDA: "border-transparent bg-destructive/10 text-destructive",
  PAGA:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  CANCELADA: "border-transparent bg-muted text-muted-foreground",
};

export function FeeSituationBadge({
  situation,
}: {
  situation: FeeSituation;
}) {
  return (
    <Badge
      variant="secondary"
      className={FEE_SITUATION_BADGE_CLASSES[situation]}
    >
      {FEE_SITUATION_LABELS[situation]}
    </Badge>
  );
}

export function formatFeeUnit(
  block: string | null | undefined,
  identification: string,
): string {
  return formatUnitLabel(block, identification);
}

export function formatFeeUnitWithStatus(
  block: string | null | undefined,
  identification: string,
  status: UnitStatus,
): string {
  const label = formatFeeUnit(block, identification);

  return status === "ATIVA" ? label : `${label} (inativa)`;
}

export function feeUnitOptionLabel(unit: FeeUnitOption): string {
  return formatFeeUnitWithStatus(
    unit.block,
    unit.identification,
    unit.status,
  );
}

export function formatFeeCompetence(competence: string): string {
  return formatCompetenceLabel(competence);
}

export type FeeTotalCard = {
  label: string;
  value: number;
  emphasis?: "default" | "destructive" | "positive";
};

export function FeeTotalsGrid({ items }: { items: FeeTotalCard[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label} className="gap-0 py-4">
          <CardContent className="space-y-1 px-4 sm:px-5">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {item.label}
            </p>
            <p
              className={cn(
                "text-xl font-semibold tabular-nums",
                item.emphasis === "destructive" && "text-destructive",
                item.emphasis === "positive" &&
                  "text-emerald-700 dark:text-emerald-400",
              )}
            >
              {formatCurrency(item.value)}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

type FeeRowActionsProps = {
  fee: FeeListItem;
  disabled?: boolean;
  showDetailsLink?: boolean;
  onEdit: (fee: FeeListItem) => void;
  onPay: (fee: FeeListItem) => void;
  onUndo: (fee: FeeListItem) => void;
  onCancel: (fee: FeeListItem) => void;
};

/** Ações administrativas disponíveis conforme o status atual da taxa. */
export function FeeRowActions({
  fee,
  disabled = false,
  showDetailsLink = true,
  onEdit,
  onPay,
  onUndo,
  onCancel,
}: FeeRowActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
      {showDetailsLink ? (
        <Button asChild variant="outline" size="sm">
          <Link href={`/taxas/${fee.id}`}>
            <Eye aria-hidden="true" />
            Detalhes
          </Link>
        </Button>
      ) : null}

      {fee.status === "PENDENTE" ? (
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(fee)}
            disabled={disabled}
          >
            <Pencil aria-hidden="true" />
            Editar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPay(fee)}
            disabled={disabled}
          >
            <CheckCircle2 aria-hidden="true" />
            Registrar pagamento
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onCancel(fee)}
            disabled={disabled}
          >
            <Ban aria-hidden="true" />
            Cancelar
          </Button>
        </>
      ) : null}

      {fee.status === "PAGA" ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onUndo(fee)}
          disabled={disabled}
        >
          <RotateCcw aria-hidden="true" />
          Desfazer pagamento
        </Button>
      ) : null}
    </div>
  );
}
