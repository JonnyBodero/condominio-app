import "server-only";
import {
  and,
  desc,
  eq,
  gt,
  ilike,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { notices, profiles } from "@/db/schema";
import { requireAuth, requireResident, requireStaffOrAdmin } from "@/lib/session";

import {
  getNoticeSituation,
  type NoticeDetail,
  type NoticeFilters,
  type NoticeListItem,
} from "../schema";

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function validPublishedCondition(now: Date): SQL | undefined {
  return and(
    eq(notices.status, "PUBLICADO"),
    or(isNull(notices.expiresAt), gt(notices.expiresAt, now)),
  );
}

function situationCondition(
  situation: Exclude<NoticeFilters["situation"], "all">,
  now: Date,
): SQL | undefined {
  switch (situation) {
    case "PUBLICADO":
      return validPublishedCondition(now);
    case "EXPIRADO":
      return and(
        eq(notices.status, "PUBLICADO"),
        isNotNull(notices.expiresAt),
        lte(notices.expiresAt, now),
      );
    default:
      return eq(notices.status, situation);
  }
}

type NoticeRow = {
  id: string;
  title: string;
  content: string;
  status: "RASCUNHO" | "PUBLICADO" | "DESPUBLICADO";
  publishedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function mapNotice(row: NoticeRow, now: Date): NoticeListItem {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    status: row.status,
    situation: getNoticeSituation(row.status, row.expiresAt, now),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const noticeListSelection = {
  id: notices.id,
  title: notices.title,
  content: notices.content,
  status: notices.status,
  publishedAt: notices.publishedAt,
  expiresAt: notices.expiresAt,
  createdAt: notices.createdAt,
  updatedAt: notices.updatedAt,
};

/** Lista todos os avisos para o ADMIN, com busca por título e filtro de situação. */
export async function getNoticesForAdmin(
  filters: NoticeFilters,
): Promise<NoticeListItem[]> {
  await requireStaffOrAdmin();
  await connection();

  const database = getDb();
  const now = new Date();
  const conditions: SQL[] = [];

  if (filters.q) {
    const pattern = `%${escapeLikePattern(filters.q)}%`;
    conditions.push(ilike(notices.title, pattern));
  }

  if (filters.situation !== "all") {
    const condition = situationCondition(filters.situation, now);

    if (condition) {
      conditions.push(condition);
    }
  }

  const rows = await database
    .select(noticeListSelection)
    .from(notices)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(notices.updatedAt), desc(notices.createdAt));

  return rows.map((row) => mapNotice(row, now));
}

/** Lista apenas avisos publicados e vigentes para o MORADOR. */
export async function getPublishedNoticesForResident(): Promise<
  NoticeListItem[]
> {
  await requireResident();
  await connection();

  const database = getDb();
  const now = new Date();

  const rows = await database
    .select(noticeListSelection)
    .from(notices)
    .where(validPublishedCondition(now))
    .orderBy(
      sql`${notices.publishedAt} desc nulls last`,
      desc(notices.createdAt),
    );

  return rows.map((row) => mapNotice(row, now));
}

/**
 * Busca um aviso pelo identificador respeitando o papel: o ADMIN acessa
 * qualquer aviso; o MORADOR apenas avisos publicados e vigentes.
 */
export async function getNoticeById(
  id: string,
): Promise<NoticeDetail | null> {
  const user = await requireAuth();
  await connection();
  const database = getDb();
  const now = new Date();
  const conditions: SQL[] = [eq(notices.id, id)];

  if (user.role === "MORADOR") {
    const validCondition = validPublishedCondition(now);

    if (validCondition) {
      conditions.push(validCondition);
    }
  }

  const [row] = await database
    .select({
      ...noticeListSelection,
      authorName: profiles.name,
    })
    .from(notices)
    .leftJoin(profiles, eq(notices.authorId, profiles.id))
    .where(and(...conditions))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    ...mapNotice(row, now),
    authorName: row.authorName ?? "Administrador",
  };
}
