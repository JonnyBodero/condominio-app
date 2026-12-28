import { z } from "zod";

import type {
  OccurrenceCategory,
  OccurrencePriority,
  OccurrenceStatus,
  UnitStatus,
  UserRole,
} from "@/db/schema";

export const OCCURRENCE_CATEGORIES = [
  "MANUTENCAO",
  "LIMPEZA",
  "SEGURANCA",
  "BARULHO",
  "OUTROS",
] as const;

export const OCCURRENCE_PRIORITIES = ["BAIXA", "MEDIA", "ALTA"] as const;

export const OCCURRENCE_STATUSES = [
  "ABERTA",
  "EM_ANDAMENTO",
  "RESOLVIDA",
  "CANCELADA",
] as const;

export type OccurrenceStatusFilter = "all" | OccurrenceStatus;
export type OccurrenceCategoryFilter = "all" | OccurrenceCategory;
export type OccurrencePriorityFilter = "all" | OccurrencePriority;

export const OCCURRENCE_STATUS_FILTERS = [
  "all",
  ...OCCURRENCE_STATUSES,
] as const;

export const ALLOWED_OCCURRENCE_TRANSITIONS: Record<
  OccurrenceStatus,
  readonly OccurrenceStatus[]
> = {
  ABERTA: ["EM_ANDAMENTO", "CANCELADA"],
  EM_ANDAMENTO: ["RESOLVIDA", "CANCELADA"],
  RESOLVIDA: ["EM_ANDAMENTO", "CANCELADA"],
  CANCELADA: [],
};

export function getAllowedOccurrenceTransitions(
  status: OccurrenceStatus,
): readonly OccurrenceStatus[] {
  return ALLOWED_OCCURRENCE_TRANSITIONS[status];
}

export function isValidOccurrenceTransition(
  fromStatus: OccurrenceStatus,
  toStatus: OccurrenceStatus,
): boolean {
  return ALLOWED_OCCURRENCE_TRANSITIONS[fromStatus].includes(toStatus);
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

const occurrenceTitleField = z
  .string()
  .trim()
  .min(3, "O título deve ter pelo menos 3 caracteres.")
  .max(120, "O título deve ter no máximo 120 caracteres.");

const occurrenceDescriptionField = z
  .string()
  .trim()
  .min(10, "A descrição deve ter pelo menos 10 caracteres.")
  .max(2000, "A descrição deve ter no máximo 2000 caracteres.");

const noteField = z
  .string()
  .trim()
  .max(500, "A observação deve ter no máximo 500 caracteres.");

export const occurrenceResidentCreateSchema = z.object({
  unitId: z.string().uuid("Selecione a unidade."),
  category: z.enum(OCCURRENCE_CATEGORIES, "Selecione a categoria."),
  title: occurrenceTitleField,
  description: occurrenceDescriptionField,
});

export type OccurrenceResidentCreateInput = z.infer<
  typeof occurrenceResidentCreateSchema
>;

export const occurrenceAdminCreateSchema = z.object({
  unitId: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isUuid(value),
      "Selecione uma unidade válida.",
    ),
  category: z.enum(OCCURRENCE_CATEGORIES, "Selecione a categoria."),
  priority: z.enum(OCCURRENCE_PRIORITIES, "Selecione a prioridade."),
  title: occurrenceTitleField,
  description: occurrenceDescriptionField,
});

export type OccurrenceAdminCreateInput = z.infer<
  typeof occurrenceAdminCreateSchema
>;

export const occurrenceStatusChangeFormSchema = z.object({
  toStatus: z.enum(OCCURRENCE_STATUSES, "Selecione o novo status."),
  note: noteField,
});

export type OccurrenceStatusChangeFormInput = z.infer<
  typeof occurrenceStatusChangeFormSchema
>;

export const occurrenceStatusChangeSchema =
  occurrenceStatusChangeFormSchema.extend({
    id: z.string().uuid("Ocorrência inválida."),
    expectedUpdatedAt: dateStringSchema,
  });

export type OccurrenceStatusChangeInput = z.infer<
  typeof occurrenceStatusChangeSchema
>;

export const occurrencePriorityFormSchema = z.object({
  priority: z.enum(OCCURRENCE_PRIORITIES, "Selecione a prioridade."),
});

export type OccurrencePriorityFormInput = z.infer<
  typeof occurrencePriorityFormSchema
>;

export const occurrencePriorityUpdateSchema =
  occurrencePriorityFormSchema.extend({
    id: z.string().uuid("Ocorrência inválida."),
    expectedUpdatedAt: dateStringSchema,
  });

export type OccurrencePriorityUpdateInput = z.infer<
  typeof occurrencePriorityUpdateSchema
>;

export const occurrenceCommentFormSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Escreva um comentário.")
    .max(1000, "O comentário deve ter no máximo 1000 caracteres."),
});

export type OccurrenceCommentFormInput = z.infer<
  typeof occurrenceCommentFormSchema
>;

export const occurrenceCommentCreateSchema =
  occurrenceCommentFormSchema.extend({
    occurrenceId: z.string().uuid("Ocorrência inválida."),
  });

export type OccurrenceCommentCreateInput = z.infer<
  typeof occurrenceCommentCreateSchema
>;

export const occurrenceCancelFormSchema = z.object({
  note: noteField,
});

export type OccurrenceCancelFormInput = z.infer<
  typeof occurrenceCancelFormSchema
>;

export const occurrenceCancelSchema = occurrenceCancelFormSchema.extend({
  id: z.string().uuid("Ocorrência inválida."),
});

export type OccurrenceCancelInput = z.infer<typeof occurrenceCancelSchema>;

export type OccurrenceActionErrorCode =
  | "VALIDATION"
  | "CONFLICT"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "INVALID_STATUS"
  | "INVALID_TRANSITION"
  | "BLOCKED";

export type OccurrenceActionResult<T = undefined> =
  | { success: true; message: string; data?: T }
  | {
      success: false;
      message: string;
      code?: OccurrenceActionErrorCode;
      errors?: Record<string, string[]>;
    };

export type ResidentOccurrenceFilters = {
  status: OccurrenceStatusFilter;
  unitId: string | null;
};

export type AdminOccurrenceFilters = {
  q: string;
  status: OccurrenceStatusFilter;
  category: OccurrenceCategoryFilter;
  priority: OccurrencePriorityFilter;
  unitId: string | null;
};

export type OccurrenceUnitOption = {
  id: string;
  block: string | null;
  identification: string;
  status: UnitStatus;
};

export type ResidentOccurrenceUnitOptions = {
  activeUnits: OccurrenceUnitOption[];
  filterUnits: OccurrenceUnitOption[];
};

export type OccurrenceListItem = {
  id: string;
  title: string;
  category: OccurrenceCategory;
  priority: OccurrencePriority;
  status: OccurrenceStatus;
  updatedAt: string;
  unitBlock: string | null;
  unitIdentification: string | null;
  authorName: string;
};

export type OccurrenceDetailItem = {
  id: string;
  title: string;
  description: string;
  category: OccurrenceCategory;
  priority: OccurrencePriority;
  status: OccurrenceStatus;
  unitId: string | null;
  unitBlock: string | null;
  unitIdentification: string | null;
  unitStatus: UnitStatus | null;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: string;
  updatedAt: string;
};

export type OccurrenceHistoryItem = {
  id: string;
  fromStatus: OccurrenceStatus | null;
  toStatus: OccurrenceStatus;
  note: string | null;
  createdAt: string;
  changedByName: string;
  changedByRole: UserRole;
};

export type OccurrenceCommentItem = {
  id: string;
  content: string;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
};

export type OccurrenceDetailData = {
  occurrence: OccurrenceDetailItem;
  history: OccurrenceHistoryItem[];
  comments: OccurrenceCommentItem[];
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

function parseStatusFilter(raw: string): OccurrenceStatusFilter {
  return (OCCURRENCE_STATUS_FILTERS as readonly string[]).includes(raw)
    ? (raw as OccurrenceStatusFilter)
    : "all";
}

function parseCategoryFilter(raw: string): OccurrenceCategoryFilter {
  return (["all", ...OCCURRENCE_CATEGORIES] as readonly string[]).includes(raw)
    ? (raw as OccurrenceCategoryFilter)
    : "all";
}

function parsePriorityFilter(raw: string): OccurrencePriorityFilter {
  return (["all", ...OCCURRENCE_PRIORITIES] as readonly string[]).includes(raw)
    ? (raw as OccurrencePriorityFilter)
    : "all";
}

function parseUnitId(raw: string): string | null {
  const trimmed = raw.trim();

  return isUuid(trimmed) ? trimmed : null;
}

export function parseResidentOccurrenceFilters(
  params: RawSearchParams,
): ResidentOccurrenceFilters {
  return {
    status: parseStatusFilter(firstParam(params.status)),
    unitId: parseUnitId(firstParam(params.unit)),
  };
}

export function parseAdminOccurrenceFilters(
  params: RawSearchParams,
): AdminOccurrenceFilters {
  return {
    q: firstParam(params.q).trim().slice(0, 100),
    status: parseStatusFilter(firstParam(params.status)),
    category: parseCategoryFilter(firstParam(params.category)),
    priority: parsePriorityFilter(firstParam(params.priority)),
    unitId: parseUnitId(firstParam(params.unit)),
  };
}
