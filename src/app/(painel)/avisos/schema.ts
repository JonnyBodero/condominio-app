import { z } from "zod";

import type { NoticeStatus } from "@/db/schema";

export const NOTICE_SITUATIONS = [
  "RASCUNHO",
  "PUBLICADO",
  "DESPUBLICADO",
  "EXPIRADO",
] as const;

export type NoticeSituation = (typeof NOTICE_SITUATIONS)[number];

export const NOTICE_SITUATION_FILTERS = ["all", ...NOTICE_SITUATIONS] as const;
export type NoticeSituationFilter =
  (typeof NOTICE_SITUATION_FILTERS)[number];

const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";
const SAO_PAULO_OFFSET_HOURS = 3;

const dateTimeLocalPattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Converte um valor de `datetime-local` (interpretado como horário de
 * Brasília/São Paulo) em `Date`. Retorna `null` quando a data é inválida.
 */
export function parseBrazilDateTime(value: string): Date | null {
  const match = dateTimeLocalPattern.exec(value.trim());

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  const wallClock = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second),
  );

  if (
    wallClock.getUTCFullYear() !== year ||
    wallClock.getUTCMonth() !== month - 1 ||
    wallClock.getUTCDate() !== day ||
    wallClock.getUTCHours() !== hour ||
    wallClock.getUTCMinutes() !== minute ||
    wallClock.getUTCSeconds() !== second
  ) {
    return null;
  }

  return new Date(
    Date.UTC(
      year,
      month - 1,
      day,
      hour + SAO_PAULO_OFFSET_HOURS,
      minute,
      second,
    ),
  );
}

/** Formata uma data ISO para o valor aceito por `<input type="datetime-local">`. */
export function formatDateTimeLocalInput(
  isoDate: string | null | undefined,
): string {
  if (!isoDate) {
    return "";
  }

  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SAO_PAULO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}T${getPart(
    "hour",
  )}:${getPart("minute")}`;
}

/** Situação exibida ao ADMIN, incluindo o estado derivado "expirado". */
export function getNoticeSituation(
  status: NoticeStatus,
  expiresAt: Date | null,
  now: Date = new Date(),
): NoticeSituation {
  if (
    status === "PUBLICADO" &&
    expiresAt !== null &&
    expiresAt.getTime() <= now.getTime()
  ) {
    return "EXPIRADO";
  }

  return status;
}

export function isUuid(value: string): boolean {
  return z.string().uuid().safeParse(value).success;
}

const dateStringSchema = z
  .string()
  .min(1, "Dados desatualizados. Recarregue a página.")
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    "Dados desatualizados. Recarregue a página.",
  );

export const noticeFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "O título deve ter pelo menos 3 caracteres.")
    .max(120, "O título deve ter no máximo 120 caracteres."),
  content: z
    .string()
    .trim()
    .min(10, "O conteúdo deve ter pelo menos 10 caracteres.")
    .max(5000, "O conteúdo deve ter no máximo 5000 caracteres."),
  expiresAt: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || parseBrazilDateTime(value) !== null,
      "Informe uma data e hora de validade válidas.",
    ),
});

export type NoticeFormInput = z.infer<typeof noticeFormSchema>;

export const noticeCreateSchema = noticeFormSchema.extend({
  publish: z.boolean(),
});

export type NoticeCreateInput = z.infer<typeof noticeCreateSchema>;

export const noticeUpdateSchema = noticeFormSchema.extend({
  id: z.string().uuid("Aviso inválido."),
  expectedUpdatedAt: dateStringSchema,
});

export type NoticeUpdateInput = z.infer<typeof noticeUpdateSchema>;

export const noticeIdSchema = z.object({
  id: z.string().uuid("Aviso inválido."),
});

export type NoticeIdInput = z.infer<typeof noticeIdSchema>;

export const noticeStatusActionSchema = noticeIdSchema.extend({
  expectedUpdatedAt: dateStringSchema,
});

export type NoticeStatusActionInput = z.infer<
  typeof noticeStatusActionSchema
>;

export type NoticeActionErrorCode =
  | "VALIDATION"
  | "CONFLICT"
  | "NOT_FOUND"
  | "INVALID_STATUS"
  | "BLOCKED";

export type NoticeActionResult<T = undefined> =
  | { success: true; message: string; data?: T }
  | {
      success: false;
      message: string;
      code?: NoticeActionErrorCode;
      errors?: Record<string, string[]>;
    };

export type NoticeFilters = {
  q: string;
  situation: NoticeSituationFilter;
};

export type NoticeListItem = {
  id: string;
  title: string;
  content: string;
  status: NoticeStatus;
  situation: NoticeSituation;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NoticeDetail = NoticeListItem & {
  authorName: string;
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

export function parseNoticeFilters(params: RawSearchParams): NoticeFilters {
  const rawSituation = firstParam(params.situation);
  const situation: NoticeSituationFilter = (
    NOTICE_SITUATION_FILTERS as readonly string[]
  ).includes(rawSituation)
    ? (rawSituation as NoticeSituationFilter)
    : "all";
  const q = firstParam(params.q).trim().slice(0, 100);

  return { q, situation };
}
