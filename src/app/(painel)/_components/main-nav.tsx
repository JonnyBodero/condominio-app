"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { UserRole } from "@/db/schema";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/painel", label: "Painel", icon: LayoutDashboard },
  { href: "/unidades", label: "Unidades", icon: Building2 },
  { href: "/moradores", label: "Moradores", icon: Users },
  { href: "/usuarios", label: "Usuários", icon: UserCog },
  { href: "/avisos", label: "Avisos", icon: Megaphone },
  { href: "/ocorrencias", label: "Ocorrências", icon: ClipboardList },
  { href: "/taxas", label: "Taxas", icon: Wallet },
];

const STAFF_NAV_ITEMS: NavItem[] = [
  { href: "/painel", label: "Painel", icon: LayoutDashboard },
  { href: "/avisos", label: "Avisos", icon: Megaphone },
  { href: "/ocorrencias", label: "Ocorrências", icon: ClipboardList },
];

const RESIDENT_NAV_ITEMS: NavItem[] = [
  { href: "/painel", label: "Painel", icon: LayoutDashboard },
  { href: "/avisos", label: "Avisos", icon: Megaphone },
  { href: "/ocorrencias", label: "Ocorrências", icon: ClipboardList },
  { href: "/taxas", label: "Taxas", icon: Wallet },
];

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/painel") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

type MainNavProps = {
  role: UserRole;
};

/** Navegação principal filtrada pelo papel do usuário autenticado. */
export function MainNav({ role }: MainNavProps) {
  const pathname = usePathname();
  const items =
    role === "ADMIN"
      ? ADMIN_NAV_ITEMS
      : role === "FUNCIONARIO"
        ? STAFF_NAV_ITEMS
        : RESIDENT_NAV_ITEMS;

  return (
    <nav
      aria-label="Navegação principal"
      className="flex items-center gap-1 overflow-x-auto py-2"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = isActivePath(pathname ?? "", item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
