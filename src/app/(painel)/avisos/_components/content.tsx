"use client";

import { useRef, useState, useTransition } from "react";
import {
  CalendarClock,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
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

import { deleteNoticeAction } from "../_actions/delete-notice";
import { publishNoticeAction } from "../_actions/publish-notice";
import { unpublishNoticeAction } from "../_actions/unpublish-notice";
import type {
  NoticeFilters,
  NoticeListItem,
  NoticeSituationFilter,
} from "../schema";
import { NoticeFormDialog } from "./notice-form-dialog";
import { NoticeStatusBadges } from "./notice-ui";

type AdminNoticesContentProps = {
  notices: NoticeListItem[];
  filters: NoticeFilters;
};

/** Lista e ações administrativas de avisos. */
export function AdminNoticesContent({
  notices,
  filters,
}: AdminNoticesContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [deletingNotice, setDeletingNotice] = useState<NoticeListItem | null>(
    null,
  );
  const [isActionPending, startActionTransition] = useTransition();
  const [isNavigating, startNavigationTransition] = useTransition();

  const editingNotice = editingNoticeId
    ? (notices.find((notice) => notice.id === editingNoticeId) ?? null)
    : null;

  const hasActiveFilters =
    filters.q !== "" || filters.situation !== "all";

  function navigateWithFilters(next: Partial<NoticeFilters>) {
    const nextFilters: NoticeFilters = { ...filters, ...next };
    const params = new URLSearchParams();

    if (nextFilters.q.trim()) {
      params.set("q", nextFilters.q.trim());
    }

    if (nextFilters.situation !== "all") {
      params.set("situation", nextFilters.situation);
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

  function handlePublish(notice: NoticeListItem) {
    startActionTransition(async () => {
      try {
        const result = await publishNoticeAction({
          id: notice.id,
          expectedUpdatedAt: notice.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (result.code === "BLOCKED") {
            setEditingNoticeId(notice.id);
          }

          if (result.code === "CONFLICT" || result.code === "NOT_FOUND") {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível publicar o aviso. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleUnpublish(notice: NoticeListItem) {
    startActionTransition(async () => {
      try {
        const result = await unpublishNoticeAction({
          id: notice.id,
          expectedUpdatedAt: notice.updatedAt,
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
          "Não foi possível despublicar o aviso. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleConfirmDelete() {
    if (!deletingNotice) {
      return;
    }

    const notice = deletingNotice;

    startActionTransition(async () => {
      try {
        const result = await deleteNoticeAction({ id: notice.id });

        if (!result.success) {
          toast.error(result.message);

          if (result.code === "NOT_FOUND") {
            setDeletingNotice(null);
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setDeletingNotice(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível excluir o aviso. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Avisos
          </h1>
          <p className="text-sm text-muted-foreground">
            Crie, publique e acompanhe os avisos do condomínio.
          </p>
        </div>
        <Button type="button" onClick={() => setIsCreateOpen(true)}>
          <Plus aria-hidden="true" />
          Novo aviso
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
                placeholder="Buscar por título"
                aria-label="Buscar avisos por título"
                className="pl-9"
              />
            </div>

            <Select
              value={filters.situation}
              onValueChange={(value) =>
                navigateWithFilters({
                  situation: value as NoticeSituationFilter,
                })
              }
            >
              <SelectTrigger
                className="w-full sm:w-48"
                aria-label="Filtrar por situação"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as situações</SelectItem>
                <SelectItem value="RASCUNHO">Rascunho</SelectItem>
                <SelectItem value="PUBLICADO">Publicado</SelectItem>
                <SelectItem value="DESPUBLICADO">Despublicado</SelectItem>
                <SelectItem value="EXPIRADO">Expirado</SelectItem>
              </SelectContent>
            </Select>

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
          {notices.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Megaphone className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">
                {hasActiveFilters
                  ? "Nenhum aviso encontrado"
                  : "Nenhum aviso cadastrado"}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "Ajuste a busca ou os filtros para encontrar o aviso desejado."
                  : "Crie o primeiro aviso para manter os moradores informados."}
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
                  Criar primeiro aviso
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y">
              {notices.map((notice) => (
                <li
                  key={notice.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/avisos/${notice.id}`}
                        className="font-medium break-words underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {notice.title}
                      </Link>
                      <NoticeStatusBadges
                        status={notice.status}
                        situation={notice.situation}
                      />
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
                    </div>

                    <p className="line-clamp-2 text-sm break-words whitespace-pre-wrap text-muted-foreground">
                      {notice.content}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/avisos/${notice.id}`}>
                        <Eye aria-hidden="true" />
                        Ver
                      </Link>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingNoticeId(notice.id)}
                      disabled={isActionPending}
                    >
                      {notice.situation === "EXPIRADO" ? (
                        <CalendarClock aria-hidden="true" />
                      ) : (
                        <Pencil aria-hidden="true" />
                      )}
                      {notice.situation === "EXPIRADO"
                        ? "Ajustar validade"
                        : "Editar"}
                    </Button>

                    {notice.situation === "RASCUNHO" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handlePublish(notice)}
                        disabled={isActionPending}
                      >
                        <Send aria-hidden="true" />
                        Publicar
                      </Button>
                    ) : null}

                    {notice.situation === "PUBLICADO" ||
                    notice.situation === "EXPIRADO" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleUnpublish(notice)}
                        disabled={isActionPending}
                      >
                        <EyeOff aria-hidden="true" />
                        Despublicar
                      </Button>
                    ) : null}

                    {notice.situation === "DESPUBLICADO" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handlePublish(notice)}
                        disabled={isActionPending}
                      >
                        <RotateCcw aria-hidden="true" />
                        Republicar
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeletingNotice(notice)}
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

      <NoticeFormDialog
        open={isCreateOpen || editingNotice !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditingNoticeId(null);
          }
        }}
        notice={editingNotice}
      />

      <ConfirmDialog
        open={deletingNotice !== null}
        onOpenChange={(open) => {
          if (!open && !isActionPending) {
            setDeletingNotice(null);
          }
        }}
        title="Excluir aviso"
        description={
          deletingNotice
            ? `Tem certeza que deseja excluir o aviso "${deletingNotice.title}"? Esta ação é definitiva e o aviso deixará de existir para todos os usuários.`
            : ""
        }
        confirmLabel="Excluir aviso"
        destructive
        isPending={isActionPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

type ResidentNoticesContentProps = {
  notices: NoticeListItem[];
};

/** Lista de avisos publicados e vigentes visível ao MORADOR. */
export function ResidentNoticesContent({
  notices,
}: ResidentNoticesContentProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Avisos
        </h1>
        <p className="text-sm text-muted-foreground">
          Comunicados publicados e vigentes do condomínio.
        </p>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          {notices.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Megaphone className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">
                Nenhum aviso publicado no momento
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Quando o condomínio publicar um aviso vigente, ele aparecerá
                aqui para leitura.
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {notices.map((notice) => {
                const publishedDate = notice.publishedAt ?? notice.createdAt;

                return (
                  <li key={notice.id}>
                    <Link
                      href={`/avisos/${notice.id}`}
                      className="flex flex-col gap-1.5 p-4 transition-colors outline-none hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 sm:p-5"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="font-medium break-words">
                          {notice.title}
                        </span>
                        <ChevronRight
                          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="line-clamp-2 text-sm break-words whitespace-pre-line text-muted-foreground">
                        {notice.content}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          Publicado em{" "}
                          {formatDateTime(new Date(publishedDate))}
                        </span>
                        <span>
                          {notice.expiresAt
                            ? `Válido até ${formatDateTime(new Date(notice.expiresAt))}`
                            : "Sem validade"}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
