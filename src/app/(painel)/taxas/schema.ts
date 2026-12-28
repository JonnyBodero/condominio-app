import { z } from "zod";

import type { FeeStatus, UnitStatus } from "@/db/schema";
import type { FeeSituation } from "@/lib/labels";

export const FEE_SITUATIONS = [
  "PENDENTE",
  "VENCIDA",
  "PAGA",
  "CANCELADA",
] as const;

export type { FeeSituation };

export const FEE_SITUATION_FILTERS = [
  "all",
  ...FEE_SITUATIONS,
] as const;
export type FeeSituationFilter = (typeof FEE_SITUATION_FILTERS)[number];

export const FEE_MIN_YEAR = 2000;
export const FEE_MAX_YEAR = 2100;
export const FEE_MAX_AMOUNT_CENTS = 100_000_000; // R$ 1.000.000,00

export function isUuid(value: string): boolean {
  return z.string().uuid().safeParse(value).success;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Converte `YYYY-MM-DD` em `Date` à meia-noite UTC, ou `null` se inválida. */
export function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

/** Formata um `Date` (meia-noite UTC) para o valor de `<input type="date">`. */
export function formatDateInput(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate(),
  )}`;
}

/** Valida uma competência no formato `YYYY-MM` com ano plausível. */
export function parseCompetence(
  value: string,
): { year: number; month: number } | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value.trim());

  if (!match) {
    return null;
  }

  const year = Number(match[1]);

  if (year < FEE_MIN_YEAR || year > FEE_MAX_YEAR) {
    return null;
  }

  return { year, month: Number(match[2]) };
}

/** Exibe a competência `YYYY-MM` como `MM/AAAA`. */
export function formatCompetenceLabel(competence: string): string {
  const parsed = parseCompetence(competence);

  if (!parsed) {
    return competence;
  }

  return `${pad2(parsed.month)}/${parsed.year}`;
}

/**
 * Converte um valor em reais digitado em pt-BR (ex.: `1.234,56`, `350,00`,
 * `350.00` ou `350`) para centavos. Retorna `null` quando inválido.
 */
export function parseCurrencyToCents(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/^R\$\s*/i, "")
    .replace(/[\s\u00a0]/g, "");

  if (!cleaned || !/^[\d.,]+$/.test(cleaned)) {
    return null;
  }

  const commaCount = (cleaned.match(/,/g) ?? []).length;

  if (commaCount > 1) {
    return null;
  }

  let normalized: string;

  if (commaCount === 1) {
    if (cleaned.includes(".")) {
      if (!/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(cleaned)) {
        return null;
      }
    } else if (!/^\d+,\d{1,2}$/.test(cleaned)) {
      return null;
    }

    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(".")) {
    if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, "");
    } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
      normalized = cleaned;
    } else {
      return null;
    }
  } else {
    if (!/^\d+$/.test(cleaned)) {
      return null;
    }

    normalized = cleaned;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [integerPart, decimalPart = ""] = normalized.split(".");
  const integerValue = Number(integerPart);

  if (!Number.isSafeInteger(integerValue)) {
    return null;
  }

  const cents =
    integerValue * 100 + Number(decimalPart.padEnd(2, "0").slice(0, 2));

  return Number.isSafeInteger(cents) ? cents : null;
}

/** Converte centavos para o formato decimal aceito pelo campo `numeric`. */
export function formatCentsToDecimal(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** Formata um valor numérico para edição no padrão pt-BR (ex.: `350,00`). */
export function formatAmountInput(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "";
  }

  return amount.toFixed(2).replace(".", ",");
}

/** Situação derivada: `Vencida` é `Pendente` com vencimento anterior a hoje. */
export function getFeeSituation(
  status: FeeStatus,
  dueDate: Date,
  today: Date,
): FeeSituation {
  if (status === "PENDENTE" && dueDate.getTime() < today.getTime()) {
    return "VENCIDA";
  }

  return status;
}

export function compareFeeUnitLabels(
  first: { block: string | null; identification: string },
  second: { block: string | null; identification: string },
): number {
  const blockComparison = (first.block ?? "").localeCompare(
    second.block ?? "",
    "pt-BR",
    { sensitivity: "base", numeric: true },
  );

  if (blockComparison !== 0) {
    return blockComparison;
  }

  return first.identification.localeCompare(second.identification, "pt-BR", {
    sensitivity: "base",
    numeric: true,
  });
}

const dateStringSchema = z
  .string()
  .min(1, "Dados desatualizados. Recarregue a página.")
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    "Dados desatualizados. Recarregue a página.",
  );

const competenceField = z
  .string()
  .trim()
  .refine(
    (value) => parseCompetence(value) !== null,
    "Informe uma competência válida (mês/ano).",
  );

const amountField = z
  .string()
  .trim()
  .min(1, "Informe o valor.")
  .superRefine((value, ctx) => {
    const cents = parseCurrencyToCents(value);

    if (cents === null) {
      ctx.addIssue({
        code: "custom",
        message: "Informe um valor válido em reais (ex.: 350,00).",
      });
      return;
    }

    if (cents <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "O valor deve ser maior que zero.",
      });
      return;
    }

    if (cents > FEE_MAX_AMOUNT_CENTS) {
      ctx.addIssue({
        code: "custom",
        message: "O valor máximo permitido é R$ 1.000.000,00.",
      });
    }
  });

const dueDateField = z
  .string()
  .trim()
  .refine(
    (value) => parseDateOnly(value) !== null,
    "Informe um vencimento válido.",
  );

const paidAtField = z
  .string()
  .trim()
  .refine(
    (value) => parseDateOnly(value) !== null,
    "Informe uma data de pagamento válida.",
  );

const notesField = z
  .string()
  .trim()
  .max(500, "A observação deve ter no máximo 500 caracteres.");

const cancelReasonField = z
  .string()
  .trim()
  .max(300, "O motivo do cancelamento deve ter no máximo 300 caracteres.");

export const feeFormSchema = z.object({
  unitId: z.string().uuid("Selecione a unidade."),
  competence: competenceField,
  amount: amountField,
  dueDate: dueDateField,
  notes: notesField,
});

export type FeeFormInput = z.infer<typeof feeFormSchema>;

export const feeCreateSchema = feeFormSchema;

export type FeeCreateInput = z.infer<typeof feeCreateSchema>;

export const feeUpdateSchema = z.object({
  id: z.string().uuid("Taxa inválida."),
  amount: amountField,
  dueDate: dueDateField,
  notes: notesField,
  expectedUpdatedAt: dateStringSchema,
});

export type FeeUpdateInput = z.infer<typeof feeUpdateSchema>;

export const feeBatchFormSchema = z.object({
  competence: competenceField,
  amount: amountField,
  dueDate: dueDateField,
});

export type FeeBatchFormInput = z.infer<typeof feeBatchFormSchema>;

export const feeBatchCreateSchema = feeBatchFormSchema;

export type FeeBatchCreateInput = z.infer<typeof feeBatchCreateSchema>;

export const feePaymentFormSchema = z.object({
  paidAt: paidAtField,
  paidAmount: amountField,
});

export type FeePaymentFormInput = z.infer<typeof feePaymentFormSchema>;

export const feePaymentSchema = feePaymentFormSchema.extend({
  id: z.string().uuid("Taxa inválida."),
  expectedUpdatedAt: dateStringSchema,
});

export type FeePaymentInput = z.infer<typeof feePaymentSchema>;

export const feeStatusActionSchema = z.object({
  id: z.string().uuid("Taxa inválida."),
  expectedUpdatedAt: dateStringSchema,
});

export type FeeStatusActionInput = z.infer<typeof feeStatusActionSchema>;

export const feeCancelFormSchema = z.object({
  cancelReason: cancelReasonField,
});

export type FeeCancelFormInput = z.infer<typeof feeCancelFormSchema>;

export const feeCancelSchema = feeCancelFormSchema.extend({
  id: z.string().uuid("Taxa inválida."),
  expectedUpdatedAt: dateStringSchema,
});

export type FeeCancelInput = z.infer<typeof feeCancelSchema>;

export type FeeActionErrorCode =
  | "VALIDATION"
  | "DUPLICATE"
  | "CONFLICT"
  | "NOT_FOUND"
  | "INVALID_STATUS"
  | "BLOCKED"
  | "FORBIDDEN";

export type FeeActionResult<T = undefined> =
  | { success: true; message: string; data?: T }
  | {
      success: false;
      message: string;
      code?: FeeActionErrorCode;
      errors?: Record<string, string[]>;
    };

export type FeeUnitOption = {
  id: string;
  block: string | null;
  identification: string;
  status: UnitStatus;
};

export type FeeListItem = {
  id: string;
  unitId: string;
  unitBlock: string | null;
  unitIdentification: string;
  unitStatus: UnitStatus;
  competence: string;
  amount: number;
  dueDate: string;
  status: FeeStatus;
  situation: FeeSituation;
  paidAt: string | null;
  paidAmount: number | null;
  cancelReason: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FeeDetail = FeeListItem & {
  createdByName: string | null;
};

export type AdminFeeTotals = {
  forecast: number;
  received: number;
  pending: number;
  overdue: number;
};

export type ResidentFeeTotals = {
  pending: number;
  overdue: number;
  paid: number;
};

export type AdminFeesResult = {
  fees: FeeListItem[];
  totals: AdminFeeTotals;
};

export type ResidentFeesResult = {
  fees: FeeListItem[];
  totals: ResidentFeeTotals;
};

export type FeeBatchPreview = {
  competence: string;
  amount: number;
  dueDate: string;
  eligibleUnits: FeeUnitOption[];
  ignoredUnits: FeeUnitOption[];
  inactiveUnits: FeeUnitOption[];
};

export type FeeBatchSummary = {
  createdCount: number;
  ignoredCount: number;
  inactiveCount: number;
  competence: string;
  amount: number;
  dueDate: string;
};

export type AdminFeeFilters = {
  q: string;
  status: FeeSituationFilter;
  competence: string | null;
  unitId: string | null;
};

export type ResidentFeeFilters = {
  status: FeeSituationFilter;
  unitId: string | null;
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

function parseSituationFilter(raw: string): FeeSituationFilter {
  return (FEE_SITUATION_FILTERS as readonly string[]).includes(raw)
    ? (raw as FeeSituationFilter)
    : "all";
}

function parseUnitId(raw: string): string | null {
  const trimmed = raw.trim();

  return isUuid(trimmed) ? trimmed : null;
}

function parseCompetenceFilter(raw: string): string | null {
  const trimmed = raw.trim();

  return parseCompetence(trimmed) !== null ? trimmed : null;
}

export function parseAdminFeeFilters(
  params: RawSearchParams,
): AdminFeeFilters {
  return {
    q: firstParam(params.q).trim().slice(0, 100),
    status: parseSituationFilter(firstParam(params.status)),
    competence: parseCompetenceFilter(firstParam(params.competence)),
    unitId: parseUnitId(firstParam(params.unit)),
  };
}

export function parseResidentFeeFilters(
  params: RawSearchParams,
): ResidentFeeFilters {
  return {
    status: parseSituationFilter(firstParam(params.status)),
    unitId: parseUnitId(firstParam(params.unit)),
  };
}
