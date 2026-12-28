"use client";

import { useRef, useState, useTransition } from "react";
import {
  Building2,
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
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
import type { UnitStatus } from "@/db/schema";
import { formatUnitLabel } from "@/lib/format";
import { UNIT_STATUS_LABELS } from "@/lib/labels";

import { deleteUnitAction } from "../_actions/delete-unit";
import { setUnitStatusAction } from "../_actions/set-unit-status";
import type {
  UnitFilters,
  UnitListItem,
  UnitStatusFilter,
} from "../schema";
import { UnitFormDialog } from "./unit-form-dialog";

type UnitsContentProps = {
  units: UnitListItem[];
  filters: UnitFilters;
};

type PendingAction =
  | { type: "delete"; unit: UnitListItem }
  | { type: "status"; unit: UnitListItem; nextStatus: UnitStatus };

const STATUS_BADGE_CLASSES: Record<UnitStatus, string> = {
  ATIVA:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  INATIVA: "border-transparent bg-muted text-muted-foreground",
};

/** Lista e ações administrativas de unidades. */
export function UnitsContent({ units, filters }: UnitsContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitListItem | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [isActionPending, startActionTransition] = useTransition();
  const [isNavigating, startNavigationTransition] = useTransition();

  const hasActiveFilters = filters.q !== "" || filters.status !== "all";

  function navigateWithFilters(next: Partial<UnitFilters>) {
    const nextFilters: UnitFilters = { ...filters, ...next };
    const params = new URLSearchParams();

    if (nextFilters.q.trim()) {
      params.set("q", nextFilters.q.trim());
    }

    if (nextFilters.status !== "all") {
      params.set("status", nextFilters.status);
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

  function openEditDialog(unit: UnitListItem) {
    setEditingUnit(unit);
  }

  function handleCreateDialogChange(open: boolean) {
    setIsCreateOpen(open);
  }

  function handleEditDialogChange(open: boolean) {
    if (!open) {
      setEditingUnit(null);
    }
  }

  function handleReactivate(unit: UnitListItem) {
    startActionTransition(async () => {
      try {
        const result = await setUnitStatusAction({
          id: unit.id,
          status: "ATIVA",
          expectedUpdatedAt: unit.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (result.code === "CONFLICT" || result.code === "NOT_FOUND") {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível reativar a unidade. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleConfirmPendingAction() {
    if (!pendingAction) {
      return;
    }

    startActionTransition(async () => {
      try {
        const result =
          pendingAction.type === "delete"
            ? await deleteUnitAction({ id: pendingAction.unit.id })
            : await setUnitStatusAction({
                id: pendingAction.unit.id,
                status: pendingAction.nextStatus,
                expectedUpdatedAt: pendingAction.unit.updatedAt,
              });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "BLOCKED" ||
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND"
          ) {
            setPendingAction(null);
          }

          if (result.code === "CONFLICT" || result.code === "NOT_FOUND") {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setPendingAction(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível concluir a ação. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  const pendingUnitLabel = pendingAction
    ? formatUnitLabel(
        pendingAction.unit.block,
        pendingAction.unit.identification,
      )
    : "";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Unidades
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastre, edite e controle o status das unidades do condomínio.
          </p>
        </div>
        <Button type="button" onClick={() => setIsCreateOpen(true)}>
          <Plus aria-hidden="true" />
          Nova unidade
        </Button>
      </div>

      <Card className="gap-0 py-4">
        <CardContent className="px-4 sm:px-5">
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
                placeholder="Buscar por identificação ou bloco"
                aria-label="Buscar unidades por identificação ou bloco"
                className="pl-9"
              />
            </div>

            <Select
              value={filters.status}
              onValueChange={(value) =>
                navigateWithFilters({ status: value as UnitStatusFilter })
              }
            >
              <SelectTrigger
                className="w-full sm:w-44"
                aria-label="Filtrar por status"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="ATIVA">Ativas</SelectItem>
                <SelectItem value="INATIVA">Inativas</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="outline"
                disabled={isNavigating}
              >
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
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          {units.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Building2 className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "Nenhuma unidade encontrada"
                  : "Nenhuma unidade cadastrada"}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Ajuste a busca ou os filtros para encontrar a unidade desejada."
                  : "Cadastre a primeira unidade para começar a organizar o condomínio."}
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
                <Button
                  type="button"
                  size="sm"
                  className="mt-2"
                  onClick={() => setIsCreateOpen(true)}
                >
                  <Plus aria-hidden="true" />
                  Cadastrar primeira unidade
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y">
              {units.map((unit) => {
                const unitLabel = formatUnitLabel(
                  unit.block,
                  unit.identification,
                );
                const residentLabel =
                  unit.residentCount === 1
                    ? "1 morador vinculado"
                    : `${unit.residentCount} moradores vinculados`;

                return (
                  <li
                    key={unit.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium break-words">{unitLabel}</p>
                        <Badge
                          variant="secondary"
                          className={STATUS_BADGE_CLASSES[unit.status]}
                        >
                          {UNIT_STATUS_LABELS[unit.status]}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        {unit.floor !== null ? (
                          <span>Andar {unit.floor}</span>
                        ) : null}
                        <span>{residentLabel}</span>
                      </div>
                      {unit.notes ? (
                        <p className="line-clamp-2 text-sm break-words whitespace-pre-wrap text-muted-foreground">
                          {unit.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(unit)}
                        disabled={isActionPending}
                      >
                        <Pencil aria-hidden="true" />
                        Editar
                      </Button>
                      {unit.status === "ATIVA" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPendingAction({
                              type: "status",
                              unit,
                              nextStatus: "INATIVA",
                            })
                          }
                          disabled={isActionPending}
                        >
                          <Power aria-hidden="true" />
                          Inativar
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleReactivate(unit)}
                          disabled={isActionPending}
                        >
                          <RotateCcw aria-hidden="true" />
                          Reativar
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() =>
                          setPendingAction({ type: "delete", unit })
                        }
                        disabled={isActionPending}
                      >
                        <Trash2 aria-hidden="true" />
                        Excluir
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <UnitFormDialog
        open={isCreateOpen || editingUnit !== null}
        onOpenChange={(open) => {
          if (editingUnit !== null) {
            handleEditDialogChange(open);
            return;
          }

          handleCreateDialogChange(open);
        }}
        unit={editingUnit}
      />

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingAction(null);
          }
        }}
        title={
          pendingAction?.type === "delete"
            ? "Excluir unidade"
            : "Inativar unidade"
        }
        description={
          pendingAction?.type === "delete"
            ? `Tem certeza que deseja excluir ${pendingUnitLabel}? Esta ação é definitiva e só é permitida para unidades sem vínculos, taxas ou ocorrências.`
            : pendingAction?.type === "status"
              ? `Tem certeza que deseja inativar ${pendingUnitLabel}? Unidades inativas não recebem novos vínculos nem entram em geração de taxas, mas o histórico é preservado.`
              : ""
        }
        confirmLabel={
          pendingAction?.type === "delete" ? "Excluir unidade" : "Inativar"
        }
        destructive={pendingAction?.type === "delete"}
        isPending={isActionPending}
        onConfirm={handleConfirmPendingAction}
      />
    </div>
  );
}
