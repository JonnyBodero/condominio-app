"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import {
  Link2,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Search,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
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
import type { UserStatus } from "@/db/schema";
import { formatUnitLabel } from "@/lib/format";
import {
  RESIDENT_LINK_TYPE_LABELS,
  RESIDENT_STATUS_LABELS,
} from "@/lib/labels";

import { deleteResidentAction } from "../_actions/delete-resident";
import { inactivateResidentAction } from "../_actions/inactivate-resident";
import { reactivateResidentAction } from "../_actions/reactivate-resident";
import { resendInviteAction } from "../_actions/resend-invite";
import type {
  ResidentFilters,
  ResidentListItem,
  ResidentStatusFilter,
  UnitOption,
} from "../schema";
import { ResidentCreateDialog } from "./resident-create-dialog";
import { ResidentEditDialog } from "./resident-edit-dialog";
import { ResidentLinksDialog } from "./resident-links-dialog";

type ResidentsContentProps = {
  residents: ResidentListItem[];
  units: UnitOption[];
  filters: ResidentFilters;
};

const STATUS_BADGE_CLASSES: Record<UserStatus, string> = {
  CONVITE_PENDENTE:
    "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  ATIVO:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  INATIVO: "border-transparent bg-muted text-muted-foreground",
};

/** Lista e ações administrativas de moradores e vínculos. */
export function ResidentsContent({
  residents,
  units,
  filters,
}: ResidentsContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingResidentId, setEditingResidentId] = useState<string | null>(
    null,
  );
  const [linksResidentId, setLinksResidentId] = useState<string | null>(null);
  const [inactivatingResident, setInactivatingResident] =
    useState<ResidentListItem | null>(null);
  const [deletingResident, setDeletingResident] =
    useState<ResidentListItem | null>(null);
  const [isActionPending, startActionTransition] = useTransition();
  const [isNavigating, startNavigationTransition] = useTransition();

  const editingResident = editingResidentId
    ? (residents.find((resident) => resident.id === editingResidentId) ?? null)
    : null;
  const linksResident = linksResidentId
    ? (residents.find((resident) => resident.id === linksResidentId) ?? null)
    : null;

  const hasActiveFilters =
    filters.q !== "" || filters.status !== "all" || filters.unitId !== null;

  function navigateWithFilters(next: Partial<ResidentFilters>) {
    const nextFilters: ResidentFilters = { ...filters, ...next };
    const params = new URLSearchParams();

    if (nextFilters.q.trim()) {
      params.set("q", nextFilters.q.trim());
    }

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

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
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

  function handleResendInvite(resident: ResidentListItem) {
    startActionTransition(async () => {
      try {
        const result = await resendInviteAction({ id: resident.id });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "NOT_FOUND" ||
            result.code === "INVALID_STATUS"
          ) {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
      } catch {
        toast.error(
          "Não foi possível reenviar o convite. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleReactivate(resident: ResidentListItem) {
    startActionTransition(async () => {
      try {
        const result = await reactivateResidentAction({
          id: resident.id,
          expectedUpdatedAt: resident.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND" ||
            result.code === "INVALID_STATUS"
          ) {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível reativar o morador. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleConfirmDelete() {
    if (!deletingResident) {
      return;
    }

    const resident = deletingResident;

    startActionTransition(async () => {
      try {
        const result = await deleteResidentAction({ id: resident.id });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND" ||
            result.code === "BLOCKED"
          ) {
            setDeletingResident(null);
            if (result.code !== "BLOCKED") {
              router.refresh();
            }
          }

          return;
        }

        toast.success(result.message);
        setDeletingResident(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível excluir o morador. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleConfirmInactivate() {
    if (!inactivatingResident) {
      return;
    }

    const resident = inactivatingResident;

    startActionTransition(async () => {
      try {
        const result = await inactivateResidentAction({
          id: resident.id,
          expectedUpdatedAt: resident.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND" ||
            result.code === "INVALID_STATUS"
          ) {
            setInactivatingResident(null);
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setInactivatingResident(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível inativar o morador. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Moradores
          </h1>
          <p className="text-sm text-muted-foreground">
            Cadastre moradores, envie convites e gerencie vínculos com as
            unidades.
          </p>
        </div>
        <Button type="button" onClick={() => setIsCreateOpen(true)}>
          <UserPlus aria-hidden="true" />
          Novo morador
        </Button>
      </div>

      <Card className="gap-0 py-4">
        <CardContent className="px-4 sm:px-5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-3 lg:flex-row lg:items-center"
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
                placeholder="Buscar por nome ou e-mail"
                aria-label="Buscar moradores por nome ou e-mail"
                className="pl-9"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:items-center">
              <Select
                value={filters.status}
                onValueChange={(value) =>
                  navigateWithFilters({
                    status: value as ResidentStatusFilter,
                  })
                }
              >
                <SelectTrigger
                  className="w-full lg:w-48"
                  aria-label="Filtrar por status"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value="CONVITE_PENDENTE">
                    Convite pendente
                  </SelectItem>
                  <SelectItem value="ATIVO">Ativos</SelectItem>
                  <SelectItem value="INATIVO">Inativos</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={filters.unitId ?? "all"}
                onValueChange={(value) =>
                  navigateWithFilters({
                    unitId: value === "all" ? null : value,
                  })
                }
              >
                <SelectTrigger
                  className="w-full lg:w-56"
                  aria-label="Filtrar por unidade"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as unidades</SelectItem>
                  {units.map((unit) => (
                    <SelectItem key={unit.id} value={unit.id}>
                      {formatUnitLabel(unit.block, unit.identification)}
                      {unit.status === "INATIVA" ? " (inativa)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          {residents.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Users className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "Nenhum morador encontrado"
                  : "Nenhum morador cadastrado"}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Ajuste a busca ou os filtros para encontrar o morador desejado."
                  : "Cadastre o primeiro morador para enviar o convite de acesso e vincular unidades."}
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
                  <UserPlus aria-hidden="true" />
                  Cadastrar primeiro morador
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y">
              {residents.map((resident) => (
                <li
                  key={resident.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium break-words">{resident.name}</p>
                      <Badge
                        variant="secondary"
                        className={STATUS_BADGE_CLASSES[resident.status]}
                      >
                        {RESIDENT_STATUS_LABELS[resident.status]}
                      </Badge>
                    </div>

                    <div className="flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-4">
                      <span className="inline-flex items-center gap-1.5 break-all">
                        <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                        {resident.email}
                      </span>
                      {resident.phone ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          {resident.phone}
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">
                        Unidades vinculadas
                      </p>
                      {resident.links.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          Sem vínculos
                        </p>
                      ) : (
                        <ul className="flex flex-wrap gap-1.5">
                          {resident.links.map((link) => (
                            <li
                              key={link.id}
                              className="inline-flex flex-wrap items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-xs"
                            >
                              <span className="font-medium">
                                {formatUnitLabel(
                                  link.unitBlock,
                                  link.unitIdentification,
                                )}
                              </span>
                              <span className="text-muted-foreground">
                                · {RESIDENT_LINK_TYPE_LABELS[link.linkType]}
                              </span>
                              {link.unitStatus === "INATIVA" ? (
                                <Badge
                                  variant="secondary"
                                  className="border-transparent bg-muted px-1.5 py-0 text-[10px] text-muted-foreground"
                                >
                                  Unidade inativa
                                </Badge>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingResidentId(resident.id)}
                      disabled={isActionPending}
                    >
                      <Pencil aria-hidden="true" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setLinksResidentId(resident.id)}
                      disabled={isActionPending}
                    >
                      <Link2 aria-hidden="true" />
                      Vínculos
                    </Button>
                    {resident.status === "CONVITE_PENDENTE" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleResendInvite(resident)}
                        disabled={isActionPending}
                      >
                        <Send aria-hidden="true" />
                        Reenviar convite
                      </Button>
                    ) : null}
                    {resident.status === "ATIVO" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setInactivatingResident(resident)}
                        disabled={isActionPending}
                      >
                        <UserX aria-hidden="true" />
                        Inativar
                      </Button>
                    ) : null}
                    {resident.status === "INATIVO" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleReactivate(resident)}
                        disabled={isActionPending}
                      >
                        <UserCheck aria-hidden="true" />
                        Reativar
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeletingResident(resident)}
                      disabled={isActionPending}
                    >
                      <Trash2 aria-hidden="true" />
                      Excluir
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ResidentCreateDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        units={units}
      />

      <ResidentEditDialog
        open={editingResident !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingResidentId(null);
          }
        }}
        resident={editingResident}
      />

      <ResidentLinksDialog
        open={linksResident !== null}
        onOpenChange={(open) => {
          if (!open) {
            setLinksResidentId(null);
          }
        }}
        resident={linksResident}
        units={units}
      />

      <ConfirmDialog
        open={inactivatingResident !== null}
        onOpenChange={(open) => {
          if (!open && !isActionPending) {
            setInactivatingResident(null);
          }
        }}
        title="Inativar morador"
        description={
          inactivatingResident
            ? `Tem certeza que deseja inativar ${inactivatingResident.name}? O acesso ao sistema será bloqueado e as sessões serão revogadas. O histórico e os vínculos serão preservados.`
            : ""
        }
        confirmLabel="Inativar morador"
        destructive
        isPending={isActionPending}
        onConfirm={handleConfirmInactivate}
      />

      <ConfirmDialog
        open={deletingResident !== null}
        onOpenChange={(open) => {
          if (!open && !isActionPending) {
            setDeletingResident(null);
          }
        }}
        title="Excluir morador"
        description={
          deletingResident
            ? `Tem certeza que deseja excluir permanentemente ${deletingResident.name}? Vínculos, perfil e acesso no Supabase Auth serão removidos. A exclusão só é permitida para moradores sem histórico em ocorrências, comentários, histórico ou taxas.`
            : ""
        }
        confirmLabel="Excluir morador"
        destructive
        isPending={isActionPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
