import "server-only";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

import type { UserListItem, UsersPageData } from "../schema";

/** Lista todos os perfis de usuário para a gestão administrativa. */
export async function getUsers(): Promise<UsersPageData> {
  const admin = await requireAdmin();
  const database = getDb();
  const rows = await database
    .select({
      id: profiles.id,
      name: profiles.name,
      email: profiles.email,
      role: profiles.role,
      status: profiles.status,
      updatedAt: profiles.updatedAt,
    })
    .from(profiles);

  const users: UserListItem[] = rows
    .map((row) => ({
      ...row,
      updatedAt: row.updatedAt.toISOString(),
    }))
    .sort((first, second) =>
      first.name.localeCompare(second.name, "pt-BR", {
        sensitivity: "base",
        numeric: true,
      }),
    );

  return { currentUserId: admin.id, users };
}
