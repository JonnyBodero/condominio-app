"use client";

import { useRef, useState, useTransition } from "react";
import {
  AlertCircle,
  ChevronRight,
  ClipboardList,
  Eye,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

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
import { formatDateTime } from "@/lib/format";
import {
  OCCURRENCE_CATEGORY_LABELS,
  OCCURRENCE_STATUS_LABELS,
} from "@/lib/labels";

import type {
  AdminOccurrenceFilters,
  OccurrenceCategoryFilter,
  OccurrenceListItem,
  OccurrencePriorityFilter,
  OccurrenceStatusFilter,
  OccurrenceUnitOption,
  ResidentOccurrenceFilters,
  ResidentOccurrenceUnitOptions,
} from "../schema";
import { AdminOccurrenceFormDialog, ResidentOccurrenceFormDialog } from "./occurrence-create-dialogs";
import {
  formatOccurrenceUnit,
  OccurrencePriorityBadge,
  OccurrenceStatusBadge,
} from "./occurrence-ui";

const STATUS_FILTER_OPTIONS: { value: OccurrenceStatusFilter; label: string }[] =
  [
    { value: "all", label: "Todos os status" },
    { value: "ABERTA", label: OCCURRENCE_STATUS_LABELS.ABERTA },
    { value: "EM_ANDAMENTO", label: OCCURRENCE_STATUS_LABELS.EM_ANDAMENTO },
    { value: "RESOLVIDA", label: OCCURRENCE_STATUS_LABELS.RESOLVIDA },
    { value: "CANCELADA", label: OCCURRENCE_STATUS_LABELS.CANCELADA },
  ];

function occurrenceUnitLabel(unit: OccurrenceUnitOption): string {
  const label = formatOccurrenceUnit(unit.block, unit.identification);

  return unit.status === "ATIVA" ? label : `${label} (inativa)`;
}

type AdminOccurrencesContentProps = {
  occurrences: OccurrenceListItem[];
  filters: AdminOccurrenceFilters;
  units: OccurrenceUnitOption[];
};

/** Lista administrativa de todas as ocorrências do condomínio. */
export function AdminOccurrencesContent({
  occurrences,
  filters,
  units,
}: AdminOccurrencesContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isNavigating, startNavigationTransition] = useTransition();

  const hasActiveFilters =
    filters.q !== "" ||
    filters.status !== "all" ||
    filters.category !== "all" ||
    filters.priority !== "all" ||
    filters.unitId !== null;

  function navigateWithFilters(next: Partial<AdminOccurrenceFilters>) {
    const nextFilters: AdminOccurrenceFilters = { ...filters, ...next };
    const params = new URLSearchParams();

    if (nextFilters.q.trim()) {
      params.set("q", nextFilters.q.trim());
    }

    if (nextFilters.status !== "all") {
      params.set("status", nextFilters.status);
    }

    if (nextFilters.category !== "all") {
      params.set("category", nextFilters.category);
    }

    if (nextFilters.priority !== "all") {
      params.set("priority", nextFilters.priority);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Ocorrências
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe, priorize e atualize todas as ocorrências do condomínio.
          </p>
        </div>
        <Button type="button" onClick={() => setIsCreateOpen(true)}>
          <Plus aria-hidden="true" />
          Nova ocorrência
        </Button>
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
                placeholder="Buscar por título ou autor"
                aria-label="Buscar ocorrências por título ou autor"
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

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              value={filters.status}
              onValueChange={(value) =>
                navigateWithFilters({
                  status: value as OccurrenceStatusFilter,
                })
              }
              disabled={isNavigating}
            >
              <SelectTrigger className="w-full" aria-label="Filtrar por status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.category}
              onValueChange={(value) =>
                navigateWithFilters({
                  category: value as OccurrenceCategoryFilter,
                })
              }
              disabled={isNavigating}
            >
              <SelectTrigger
                className="w-full"
                aria-label="Filtrar por categoria"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {(
                  Object.keys(OCCURRENCE_CATEGORY_LABELS) as Array<
                    keyof typeof OCCURRENCE_CATEGORY_LABELS
                  >
                ).map((category) => (
                  <SelectItem key={category} value={category}>
                    {OCCURRENCE_CATEGORY_LABELS[category]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.priority}
              onValueChange={(value) =>
                navigateWithFilters({
                  priority: value as OccurrencePriorityFilter,
                })
              }
              disabled={isNavigating}
            >
              <SelectTrigger
                className="w-full"
                aria-label="Filtrar por prioridade"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as prioridades</SelectItem>
                <SelectItem value="BAIXA">Baixa</SelectItem>
                <SelectItem value="MEDIA">Média</SelectItem>
                <SelectItem value="ALTA">Alta</SelectItem>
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
              <SelectTrigger className="w-full" aria-label="Filtrar por unidade">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as unidades</SelectItem>
                {units.map((unit) => (
                  <SelectItem key={unit.id} value={unit.id}>
                    {occurrenceUnitLabel(unit)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          {occurrences.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <ClipboardList className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "Nenhuma ocorrência encontrada"
                  : "Nenhuma ocorrência registrada"}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Ajuste a busca ou os filtros para encontrar a ocorrência desejada."
                  : "Quando moradores abrirem ocorrências ou você registrar uma, ela aparecerá aqui."}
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
                  Registrar primeira ocorrência
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y">
              {occurrences.map((occurrence) => (
                <li
                  key={occurrence.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/ocorrencias/${occurrence.id}`}
                        className="font-medium break-words underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {occurrence.title}
                      </Link>
                      <OccurrenceStatusBadge status={occurrence.status} />
                      <OccurrencePriorityBadge priority={occurrence.priority} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span>{OCCURRENCE_CATEGORY_LABELS[occurrence.category]}</span>
                      <span>
                        {formatOccurrenceUnit(
                          occurrence.unitBlock,
                          occurrence.unitIdentification,
                        )}
                      </span>
                      <span>Por {occurrence.authorName}</span>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Última atualização em{" "}
                      {formatDateTime(new Date(occurrence.updatedAt))}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 sm:justify-end">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/ocorrencias/${occurrence.id}`}>
                        <Eye aria-hidden="true" />
                        Ver
                      </Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <AdminOccurrenceFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        units={units}
      />
    </div>
  );
}

type ResidentOccurrencesContentProps = {
  occurrences: OccurrenceListItem[];
  filters: ResidentOccurrenceFilters;
  unitOptions: ResidentOccurrenceUnitOptions;
};

/** Lista das ocorrências abertas pelo MORADOR autenticado. */
export function ResidentOccurrencesContent({
  occurrences,
  filters,
  unitOptions,
}: ResidentOccurrencesContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isNavigating, startNavigationTransition] = useTransition();

  const hasActiveUnits = unitOptions.activeUnits.length > 0;
  const hasActiveFilters = filters.status !== "all" || filters.unitId !== null;

  function navigateWithFilters(next: Partial<ResidentOccurrenceFilters>) {
    const nextFilters: ResidentOccurrenceFilters = { ...filters, ...next };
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Ocorrências
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe as ocorrências que você abriu no condomínio.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          disabled={!hasActiveUnits}
        >
          <Plus aria-hidden="true" />
          Nova ocorrência
        </Button>
      </div>

      {!hasActiveUnits ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            Você não possui unidades ativas vinculadas ao seu cadastro. Para
            abrir uma ocorrência, procure o administrador do condomínio e
            regularize seu vínculo com uma unidade ativa.
          </p>
        </div>
      ) : null}

      <Card className="gap-0 py-4">
        <CardContent className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:px-5">
          <Select
            value={filters.status}
            onValueChange={(value) =>
              navigateWithFilters({ status: value as OccurrenceStatusFilter })
            }
            disabled={isNavigating}
          >
            <SelectTrigger
              className="w-full sm:w-52"
              aria-label="Filtrar por status"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTER_OPTIONS.map((option) => (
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
              {unitOptions.filterUnits.map((unit) => (
                <SelectItem key={unit.id} value={unit.id}>
                  {occurrenceUnitLabel(unit)}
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
          {occurrences.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <ClipboardList className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "Nenhuma ocorrência encontrada"
                  : "Você ainda não abriu ocorrências"}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Ajuste os filtros para encontrar a ocorrência desejada."
                  : hasActiveUnits
                    ? "Ao identificar um problema no condomínio, abra uma ocorrência para acompanhar o atendimento."
                    : "Regularize seu vínculo com uma unidade ativa junto ao administrador para poder abrir ocorrências."}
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
              ) : hasActiveUnits ? (
                <Button
                  type="button"
                  size="sm"
                  className="mt-2"
                  onClick={() => setIsCreateOpen(true)}
                >
                  <Plus aria-hidden="true" />
                  Abrir primeira ocorrência
                </Button>
              ) : null}
            </div>
          ) : (
            <ul className="divide-y">
              {occurrences.map((occurrence) => (
                <li key={occurrence.id}>
                  <Link
                    href={`/ocorrencias/${occurrence.id}`}
                    className="flex flex-col gap-1.5 p-4 transition-colors outline-none hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 sm:p-5"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-medium break-words">
                        {occurrence.title}
                      </span>
                      <ChevronRight
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <OccurrenceStatusBadge status={occurrence.status} />
                      <OccurrencePriorityBadge priority={occurrence.priority} />
                      <Badge variant="outline" className="font-normal">
                        {OCCURRENCE_CATEGORY_LABELS[occurrence.category]}
                      </Badge>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {formatOccurrenceUnit(
                          occurrence.unitBlock,
                          occurrence.unitIdentification,
                        )}
                      </span>
                      <span>
                        Última atualização em{" "}
                        {formatDateTime(new Date(occurrence.updatedAt))}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {hasActiveUnits ? (
        <ResidentOccurrenceFormDialog
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          activeUnits={unitOptions.activeUnits}
        />
      ) : null}
    </div>
  );
}
