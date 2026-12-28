"use client";

import { useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { signOutAction } from "@/app/(auth)/login/_actions/sign-out";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@/db/schema";
import { ROLE_LABELS } from "@/lib/labels";

type UserMenuProps = {
  name: string;
  role: UserRole;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return "?";
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Identificação do usuário autenticado e ação de encerrar a sessão. */
export function UserMenu({ name, role }: UserMenuProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      try {
        const result = await signOutAction();

        if (!result.success) {
          toast.error(result.message);
          return;
        }

        toast.success("Sessão encerrada.");
        router.replace("/login");
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível sair. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
        >
          {getInitials(name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="max-w-24 truncate text-sm font-medium sm:max-w-48">
            {name}
          </span>
          <span className="text-xs text-muted-foreground">
            {ROLE_LABELS[role]}
          </span>
        </span>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleSignOut}
        disabled={isPending}
        aria-label={isPending ? "Saindo..." : "Sair"}
      >
        {isPending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="size-4" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{isPending ? "Saindo..." : "Sair"}</span>
      </Button>
    </div>
  );
}
