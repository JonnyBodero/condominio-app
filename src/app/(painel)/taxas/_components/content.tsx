"use client";

import { useRef, useState, useTransition } from "react";
import {
  ChevronRight,
  Layers,
  Loader2,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/format";
import { FEE_SITUATION_LABELS } from "@/lib/labels";

import { undoFeePaymentAction } from "../_actions/undo-fee-payment";
import type {
  AdminFeeFilters,
  AdminFeeTotals,
  FeeListItem,
  FeeSituationFilter,
  FeeUnitOption,
  ResidentFeeFilters,
  ResidentFeeTotals,
} from "../schema";
import { FeeBatchDialog } from "./fee-batch-dialog";
import { FeeCancelDialog } from "./fee-cancel-dialog";
import { FeeFormDialog } from "./fee-form-dialog";
import { FeePaymentDialog } from "./fee-payment-dialog";
import {
  FeeRowActions,
  FeeSituationBadge,
  FeeTotalsGrid,
  feeUnitOptionLabel,
  formatFeeCompetence,
  formatFeeUnitWithStatus,
  type FeeTotalCard,
} from "./fee-ui";

const SITUATION_FILTER_OPTIONS: {
  value: FeeSituationFilter;
  label: string;
}[] = [
  { value: "all", label: "Todas as situações" },
  { value: "PENDENTE", label: FEE_SITUATION_LABELS.PENDENTE },
  { value: "VENCIDA", label: FEE_SITUATION_LABELS.VENCIDA },
  { value: "PAGA", label: FEE_SITUATION_LABELS.PAGA },
  { value: "CANCELADA", label: FEE_SITUATION_LABELS.CANCELADA },
];

type AdminFeesContentProps = {
  fees: FeeListItem[];
  filters: AdminFeeFilters;
  totals: AdminFeeTotals;
  units: FeeUnitOption[];
  competences: string[];
};

/** Lista, filtros, totais e ações administrativas de taxas. */
export function AdminFeesContent({
  fees,
  filters,
  totals,
  units,
  competences,
}: AdminFeesContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isBatchOpen, setIsBatchOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<FeeListItem | null>(null);
  const [payingFee, setPayingFee] = useState<FeeListItem | null>(null);
  const [cancelingFee, setCancelingFee] = useState<FeeListItem | null>(null);
  const [undoingFee, setUndoingFee] = useState<FeeListItem | null>(null);
  const [isActionPending, startActionTransition] = useTransition();
  const [isNavigating, startNavigationTransition] = useTransition();

  const competenceSelectOptions =
    filters.competence && !competences.includes(filters.competence)
      ? [filters.competence, ...competences]
      : competences;

  const hasActiveFilters =
    filters.q !== "" ||
    filters.status !== "all" ||
    filters.competence !== null ||
    filters.unitId !== null;

  const totalItems: FeeTotalCard[] = [
    { label: "Previsto", value: totals.forecast },
    { label: "Recebido", value: totals.received, emphasis: "positive" },
    { label: "Pendente", value: totals.pending },
    { label: "Vencido", value: totals.overdue, emphasis: "destructive" },
  ];

  function navigateWithFilters(next: Partial<AdminFeeFilters>) {
    const nextFilters: AdminFeeFilters = { ...filters, ...next };
    const params = new URLSearchParams();

    if (nextFilters.q.trim()) {
      params.set("q", nextFilters.q.trim());
    }

    if (nextFilters.status !== "all") {
      params.set("status", nextFilters.status);
    }

    if (nextFilters.competence) {
      params.set("competence", nextFilters.competence);
    }

    if (nextFilters.unitId) {
      params.set("unit", nextFilters.unitId);
    }

    const query = params.toString();

    startNavigationTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    });
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("q");
    navigateWithFilters({ q: typeof query === "string" ? query : "" });
  }

  function handleClearFilters() {
    if (searchInputRef.current) {
      searchInputRef.current.value = "";
    }

    startNavigationTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  }

  function handleConfirmUndo() {
    if (!undoingFee) {
      return;
    }

    const fee = undoingFee;

    startActionTransition(async () => {
      try {
        const result = await undoFeePaymentAction({
          id: fee.id,
          expectedUpdatedAt: fee.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND" ||
            result.code === "INVALID_STATUS" ||
            result.code === "BLOCKED"
          ) {
            setUndoingFee(null);
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setUndoingFee(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível desfazer o pagamento. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Taxas
          </h1>
          <p className="text-sm text-muted-foreground">
            Controle as taxas condominiais por unidade e competência.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsBatchOpen(true)}
          >
            <Layers aria-hidden="true" />
            Gerar em lote
          </Button>
          <Button type="button" onClick={() => setIsCreateOpen(true)}>
            <Plus aria-hidden="true" />
            Nova taxa
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <FeeTotalsGrid items={totalItems} />
        <p className="text-xs text-muted-foreground">
          Totais do filtro atual. Taxas canceladas não entram nos totais.
        </p>
      </div>

      <Card className="gap-0 py-4">
        <CardContent className="space-y-3 px-4 sm:px-5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
            role="search"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                key={filters.q}
                ref={searchInputRef}
                name="q"
                defaultValue={filters.q}
                placeholder="Buscar por unidade, competência ou observação"
                aria-label="Buscar taxas por unidade, competência ou observação"
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button type="submit" variant="outline" disabled={isNavigating}>
                {isNavigating ? (
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Search aria-hidden="true" />
                )}
                Filtrar
              </Button>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleClearFilters}
                  disabled={isNavigating}
                >
                  Limpar filtros
                </Button>
              ) : null}
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              value={filters.status}
              onValueChange={(value) =>
                navigateWithFilters({
                  status: value as FeeSituationFilter,
                })
              }
              disabled={isNavigating}
            >
              <SelectTrigger
                className="w-full"
                aria-label="Filtrar por situação"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SITUATION_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.competence ?? "all"}
              onValueChange={(value) =>
                navigateWithFilters({
                  competence: value === "all" ? null : value,
                })
              }
              disabled={isNavigating}
            >
              <SelectTrigger
                className="w-full"
                aria-label="Filtrar por competência"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as competências</SelectItem>
                {competenceSelectOptions.map((competence) => (
                  <SelectItem key={competence} value={competence}>
                    {formatFeeCompetence(competence)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.unitId ?? "all"}
              onValueChange={(value) =>
                navigateWithFilters({
                  unitId: value === "all" ? null : value,
                })
              }
              disabled={isNavigating}
            >
              <SelectTrigger
                className="w-full"
                aria-label="Filtrar por unidade"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as unidades</SelectItem>
                {units.map((unit) => (
                  <SelectItem key={unit.id} value={unit.id}>
                    {feeUnitOptionLabel(unit)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          {fees.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Wallet className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "Nenhuma taxa encontrada"
                  : "Nenhuma taxa cadastrada"}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Ajuste a busca ou os filtros para encontrar a taxa desejada."
                  : "Crie uma taxa individual ou gere em lote para as unidades ativas do condomínio."}
              </p>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={handleClearFilters}
                >
                  Limpar filtros
                </Button>
              ) : (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsBatchOpen(true)}
                  >
                    <Layers aria-hidden="true" />
                    Gerar em lote
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setIsCreateOpen(true)}
                  >
                    <Plus aria-hidden="true" />
                    Criar primeira taxa
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <ul className="divide-y">
              {fees.map((fee) => (
                <li
                  key={fee.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/taxas/${fee.id}`}
                        className="font-medium break-words underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {formatFeeUnitWithStatus(
                          fee.unitBlock,
                          fee.unitIdentification,
                          fee.unitStatus,
                        )}
                      </Link>
                      <FeeSituationBadge situation={fee.situation} />
                      <span className="text-sm text-muted-foreground">
                        Competência {formatFeeCompetence(fee.competence)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                      <span className="font-medium">
                        {formatCurrency(fee.amount)}
                      </span>
                      <span className="text-muted-foreground">
                        Vencimento em {formatDate(new Date(fee.dueDate))}
                      </span>
                      {fee.status === "PAGA" && fee.paidAt ? (
                        <span className="text-muted-foreground">
                          Pago em {formatDate(new Date(fee.paidAt))}
                          {fee.paidAmount !== null
                            ? ` · ${formatCurrency(fee.paidAmount)}`
                            : ""}
                        </span>
                      ) : null}
                    </div>

                    {fee.notes ? (
                      <p className="line-clamp-2 text-sm break-words whitespace-pre-wrap text-muted-foreground">
                        {fee.notes}
                      </p>
                    ) : null}
                  </div>

                  <FeeRowActions
                    fee={fee}
                    disabled={isActionPending}
                    onEdit={setEditingFee}
                    onPay={setPayingFee}
                    onUndo={setUndoingFee}
                    onCancel={setCancelingFee}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <FeeFormDialog
        open={isCreateOpen || editingFee !== null}
        onOpenChange={(open) => {
          if (editingFee !== null) {
            if (!open) {
              setEditingFee(null);
            }
            return;
          }

          setIsCreateOpen(open);
        }}
        fee={editingFee}
        units={units}
      />

      <FeeBatchDialog open={isBatchOpen} onOpenChange={setIsBatchOpen} />

      <FeePaymentDialog
        open={payingFee !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPayingFee(null);
          }
        }}
        fee={payingFee}
      />

      <FeeCancelDialog
        open={cancelingFee !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCancelingFee(null);
          }
        }}
        fee={cancelingFee}
      />

      <ConfirmDialog
        open={undoingFee !== null}
        onOpenChange={(open) => {
          if (!open) {
            setUndoingFee(null);
          }
        }}
        title="Desfazer pagamento"
        description={
          undoingFee
            ? `Tem certeza que deseja desfazer o pagamento da taxa de ${formatFeeUnitWithStatus(
                undoingFee.unitBlock,
                undoingFee.unitIdentification,
                undoingFee.unitStatus,
              )} — competência ${formatFeeCompetence(
                undoingFee.competence,
              )}? A taxa voltará para Pendente e a data e o valor do pagamento serão removidos.`
            : ""
        }
        confirmLabel="Desfazer pagamento"
        isPending={isActionPending}
        onConfirm={handleConfirmUndo}
      />
    </div>
  );
}

type ResidentFeesContentProps = {
  fees: FeeListItem[];
  filters: ResidentFeeFilters;
  totals: ResidentFeeTotals;
  units: FeeUnitOption[];
};

/** Consulta somente leitura das taxas das unidades vinculadas ao MORADOR. */
export function ResidentFeesContent({
  fees,
  filters,
  totals,
  units,
}: ResidentFeesContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isNavigating, startNavigationTransition] = useTransition();

  const hasLinkedUnits = units.length > 0;
  const hasActiveFilters =
    filters.status !== "all" || filters.unitId !== null;

  const totalItems: FeeTotalCard[] = [
    { label: "Pendente", value: totals.pending },
    { label: "Vencido", value: totals.overdue, emphasis: "destructive" },
    { label: "Pago", value: totals.paid, emphasis: "positive" },
  ];

  function navigateWithFilters(next: Partial<ResidentFeeFilters>) {
    const nextFilters: ResidentFeeFilters = { ...filters, ...next };
    const params = new URLSearchParams();

    if (nextFilters.status !== "all") {
      params.set("status", nextFilters.status);
    }

    if (nextFilters.unitId) {
      params.set("unit", nextFilters.unitId);
    }

    const query = params.toString();

    startNavigationTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    });
  }

  function handleClearFilters() {
    startNavigationTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Taxas
        </h1>
        <p className="text-sm text-muted-foreground">
          Consulte as taxas e os pagamentos das unidades vinculadas a você.
        </p>
      </div>

      {!hasLinkedUnits ? (
        <Card className="gap-0 py-0">
          <CardContent className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Wallet className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium">Sem unidades vinculadas</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Você ainda não possui vínculo com nenhuma unidade. Quando o
              administrador vincular uma unidade ao seu cadastro, as taxas
              aparecerão aqui.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-2">
            <FeeTotalsGrid items={totalItems} />
            <p className="text-xs text-muted-foreground">
              Totais do filtro atual. Taxas canceladas não entram nos totais.
            </p>
          </div>

          <Card className="gap-0 py-4">
            <CardContent className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:px-5">
              <Select
                value={filters.status}
                onValueChange={(value) =>
                  navigateWithFilters({
                    status: value as FeeSituationFilter,
                  })
                }
                disabled={isNavigating}
              >
                <SelectTrigger
                  className="w-full sm:w-52"
                  aria-label="Filtrar por situação"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SITUATION_FILTER_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={filters.unitId ?? "all"}
                onValueChange={(value) =>
                  navigateWithFilters({
                    unitId: value === "all" ? null : value,
                  })
                }
                disabled={isNavigating}
              >
                <SelectTrigger
                  className="w-full sm:w-64"
                  aria-label="Filtrar por unidade"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as unidades</SelectItem>
                  {units.map((unit) => (
                    <SelectItem key={unit.id} value={unit.id}>
                      {feeUnitOptionLabel(unit)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleClearFilters}
                  disabled={isNavigating}
                >
                  Limpar filtros
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card className="gap-0 overflow-hidden py-0">
            <CardContent className="px-0">
              {fees.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                  <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Wallet className="size-5" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-medium">
                    {hasActiveFilters
                      ? "Nenhuma taxa encontrada"
                      : "Nenhuma taxa registrada"}
                  </p>
                  <p className="max-w-md text-sm text-muted-foreground">
                    {hasActiveFilters
                      ? "Ajuste os filtros para encontrar a taxa desejada."
                      : "Quando o administrador gerar taxas para suas unidades, elas aparecerão aqui."}
                  </p>
                  {hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={handleClearFilters}
                    >
                      Limpar filtros
                    </Button>
                  ) : null}
                </div>
              ) : (
                <ul className="divide-y">
                  {fees.map((fee) => (
                    <li key={fee.id}>
                      <Link
                        href={`/taxas/${fee.id}`}
                        className="flex flex-col gap-1.5 p-4 transition-colors outline-none hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 sm:p-5"
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="font-medium break-words">
                            {formatFeeUnitWithStatus(
                              fee.unitBlock,
                              fee.unitIdentification,
                              fee.unitStatus,
                            )}
                          </span>
                          <ChevronRight
                            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                          <FeeSituationBadge situation={fee.situation} />
                          <Badge variant="outline" className="font-normal">
                            Competência {formatFeeCompetence(fee.competence)}
                          </Badge>
                        </span>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                          <span className="font-medium">
                            {formatCurrency(fee.amount)}
                          </span>
                          <span className="text-muted-foreground">
                            Vencimento em{" "}
                            {formatDate(new Date(fee.dueDate))}
                          </span>
                        </span>
                        {fee.status === "PAGA" && fee.paidAt ? (
                          <span className="text-xs text-muted-foreground">
                            Pago em {formatDate(new Date(fee.paidAt))}
                            {fee.paidAmount !== null
                              ? ` · ${formatCurrency(fee.paidAmount)}`
                              : ""}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
