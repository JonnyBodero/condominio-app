"use client";

import { useState, useTransition } from "react";
import {
  Mail,
  Send,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { UserRole, UserStatus } from "@/db/schema";
import { RESIDENT_STATUS_LABELS, ROLE_LABELS } from "@/lib/labels";

import { deleteUserAction } from "../_actions/delete-user";
import { inactivateUserAction } from "../_actions/inactivate-user";
import { reactivateUserAction } from "../_actions/reactivate-user";
import { resendUserInviteAction } from "../_actions/resend-invite";
import type { UserListItem } from "../schema";
import { UserCreateDialog } from "./user-create-dialog";
import { UserRoleDialog } from "./user-role-dialog";

type UsersContentProps = {
  users: UserListItem[];
  currentUserId: string;
};

const STATUS_BADGE_CLASSES: Record<UserStatus, string> = {
  CONVITE_PENDENTE:
    "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  ATIVO:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  INATIVO: "border-transparent bg-muted text-muted-foreground",
};

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  ADMIN: "border-transparent bg-primary/10 text-primary",
  FUNCIONARIO:
    "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  MORADOR: "border-transparent bg-muted text-muted-foreground",
};

/** Lista e ações administrativas de usuários e papéis. */
export function UsersContent({ users, currentUserId }: UsersContentProps) {
  const router = useRouter();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingRoleUserId, setEditingRoleUserId] = useState<string | null>(
    null,
  );
  const [inactivatingUser, setInactivatingUser] = useState<UserListItem | null>(
    null,
  );
  const [deletingUser, setDeletingUser] = useState<UserListItem | null>(null);
  const [isActionPending, startActionTransition] = useTransition();

  const editingRoleUser = editingRoleUserId
    ? (users.find((user) => user.id === editingRoleUserId) ?? null)
    : null;

  function handleResendInvite(user: UserListItem) {
    startActionTransition(async () => {
      try {
        const result = await resendUserInviteAction({ id: user.id });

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

  function handleReactivate(user: UserListItem) {
    startActionTransition(async () => {
      try {
        const result = await reactivateUserAction({
          id: user.id,
          expectedUpdatedAt: user.updatedAt,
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
          "Não foi possível reativar o usuário. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleConfirmInactivate() {
    if (!inactivatingUser) {
      return;
    }

    const user = inactivatingUser;

    startActionTransition(async () => {
      try {
        const result = await inactivateUserAction({
          id: user.id,
          expectedUpdatedAt: user.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND" ||
            result.code === "INVALID_STATUS" ||
            result.code === "FORBIDDEN"
          ) {
            setInactivatingUser(null);
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setInactivatingUser(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível inativar o usuário. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  function handleConfirmDelete() {
    if (!deletingUser) {
      return;
    }

    const user = deletingUser;

    startActionTransition(async () => {
      try {
        const result = await deleteUserAction({ id: user.id });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND" ||
            result.code === "BLOCKED" ||
            result.code === "FORBIDDEN"
          ) {
            setDeletingUser(null);
            if (result.code !== "BLOCKED") {
              router.refresh();
            }
          }

          return;
        }

        toast.success(result.message);
        setDeletingUser(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível excluir o usuário. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Usuários
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerencie acessos, papéis e status de administradores, funcionários e
            moradores.
          </p>
        </div>
        <Button type="button" onClick={() => setIsCreateOpen(true)}>
          <UserPlus aria-hidden="true" />
          Novo usuário
        </Button>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          {users.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Users className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">Nenhum usuário cadastrado</p>
              <p className="max-w-md text-sm text-muted-foreground">
                Crie o primeiro usuário para conceder acesso ao sistema.
              </p>
              <Button
                type="button"
                size="sm"
                className="mt-2"
                onClick={() => setIsCreateOpen(true)}
              >
                <UserPlus aria-hidden="true" />
                Criar primeiro usuário
              </Button>
            </div>
          ) : (
            <ul className="divide-y">
              {users.map((user) => {
                const isSelf = user.id === currentUserId;

                return (
                  <li
                    key={user.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                  >
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium break-words">{user.name}</p>
                        {isSelf ? (
                          <Badge
                            variant="secondary"
                            className="border-transparent bg-muted text-muted-foreground"
                          >
                            Você
                          </Badge>
                        ) : null}
                        <Badge
                          variant="secondary"
                          className={ROLE_BADGE_CLASSES[user.role]}
                        >
                          {ROLE_LABELS[user.role]}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className={STATUS_BADGE_CLASSES[user.status]}
                        >
                          {RESIDENT_STATUS_LABELS[user.status]}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="break-all">{user.email}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingRoleUserId(user.id)}
                        disabled={isActionPending || isSelf}
                        title={
                          isSelf
                            ? "Você não pode alterar o próprio papel."
                            : undefined
                        }
                      >
                        <UserCog aria-hidden="true" />
                        Alterar papel
                      </Button>
                      {user.status === "CONVITE_PENDENTE" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleResendInvite(user)}
                          disabled={isActionPending}
                        >
                          <Send aria-hidden="true" />
                          Reenviar convite
                        </Button>
                      ) : null}
                      {user.status === "ATIVO" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setInactivatingUser(user)}
                          disabled={isActionPending || isSelf}
                          title={
                            isSelf
                              ? "Você não pode inativar o próprio usuário."
                              : undefined
                          }
                        >
                          <UserX aria-hidden="true" />
                          Inativar
                        </Button>
                      ) : null}
                      {user.status === "INATIVO" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleReactivate(user)}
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
                        onClick={() => setDeletingUser(user)}
                        disabled={isActionPending || isSelf}
                        title={
                          isSelf
                            ? "Você não pode excluir o próprio usuário."
                            : undefined
                        }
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

      <UserCreateDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
      />

      <UserRoleDialog
        key={editingRoleUser?.id ?? "no-user"}
        open={editingRoleUser !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingRoleUserId(null);
          }
        }}
        user={editingRoleUser}
      />

      <ConfirmDialog
        open={inactivatingUser !== null}
        onOpenChange={(open) => {
          if (!open && !isActionPending) {
            setInactivatingUser(null);
          }
        }}
        title="Inativar usuário"
        description={
          inactivatingUser
            ? `Tem certeza que deseja inativar ${inactivatingUser.name}? O acesso ao sistema será bloqueado e as sessões serão revogadas. O histórico será preservado.`
            : ""
        }
        confirmLabel="Inativar usuário"
        destructive
        isPending={isActionPending}
        onConfirm={handleConfirmInactivate}
      />

      <ConfirmDialog
        open={deletingUser !== null}
        onOpenChange={(open) => {
          if (!open && !isActionPending) {
            setDeletingUser(null);
          }
        }}
        title="Excluir usuário"
        description={
          deletingUser
            ? `Tem certeza que deseja excluir permanentemente ${deletingUser.name}? Vínculos, perfil e acesso no Supabase Auth serão removidos. A exclusão só é permitida para usuários sem histórico.`
            : ""
        }
        confirmLabel="Excluir usuário"
        destructive
        isPending={isActionPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
