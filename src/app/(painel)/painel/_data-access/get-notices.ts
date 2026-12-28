import "server-only";
import { and, count, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { notices } from "@/db/schema";
import { requireAuth, requireStaffOrAdmin } from "@/lib/session";

export type RecentNotice = {
  id: string;
  title: string;
  content: string;
  publishedAt: Date | null;
  createdAt: Date;
};

/** Aviso publicado e vigente: status PUBLICADO e sem validade expirada. */
function getValidPublishedNoticeCondition(now: Date) {
  return and(
    eq(notices.status, "PUBLICADO"),
    or(isNull(notices.expiresAt), gt(notices.expiresAt, now)),
  );
}

/** Quantidade de avisos publicados e vigentes no momento da consulta. */
export async function getValidPublishedNoticesCount(): Promise<number> {
  await requireStaffOrAdmin();
  await connection();
  const database = getDb();
  const now = new Date();

  const [row] = await database
    .select({ total: count() })
    .from(notices)
    .where(getValidPublishedNoticeCondition(now));

  return Number(row?.total ?? 0);
}

/**
 * Os 5 avisos publicados e vigentes mais recentes (publicação mais recente,
 * com fallback para a data de criação).
 */
export async function getRecentValidNotices(): Promise<RecentNotice[]> {
  await requireAuth();
  await connection();
  const database = getDb();
  const now = new Date();

  return database
    .select({
      id: notices.id,
      title: notices.title,
      content: notices.content,
      publishedAt: notices.publishedAt,
      createdAt: notices.createdAt,
    })
    .from(notices)
    .where(getValidPublishedNoticeCondition(now))
    .orderBy(
      sql`${notices.publishedAt} desc nulls last`,
      desc(notices.createdAt),
    )
    .limit(5);
}
