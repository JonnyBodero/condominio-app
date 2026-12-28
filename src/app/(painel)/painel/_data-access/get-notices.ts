import "server-only";
import { and, count, desc, eq, gt, isNull, or, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { notices } from "@/db/schema";
import { requireAdmin, requireAuth } from "@/lib/session";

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
  await requireAdmin();
  const database = getDb();

  const [row] = await database
    .select({ total: count() })
    .from(notices)
    .where(getValidPublishedNoticeCondition(new Date()));

  return Number(row?.total ?? 0);
}

/**
 * Os 5 avisos publicados e vigentes mais recentes (publicação mais recente,
 * com fallback para a data de criação).
 */
export async function getRecentValidNotices(): Promise<RecentNotice[]> {
  await requireAuth();
  const database = getDb();

  return database
    .select({
      id: notices.id,
      title: notices.title,
      content: notices.content,
      publishedAt: notices.publishedAt,
      createdAt: notices.createdAt,
    })
    .from(notices)
    .where(getValidPublishedNoticeCondition(new Date()))
    .orderBy(
      sql`${notices.publishedAt} desc nulls last`,
      desc(notices.createdAt),
    )
    .limit(5);
}
