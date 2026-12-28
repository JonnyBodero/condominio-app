import { z } from "zod";

import type { UnitStatus } from "@/db/schema";

export const UNIT_STATUSES = ["ATIVA", "INATIVA"] as const;
export const UNIT_STATUS_FILTERS = ["all", "ATIVA", "INATIVA"] as const;
export type UnitStatusFilter = (typeof UNIT_STATUS_FILTERS)[number];

const dateStringSchema = z
  .string()
  .min(1, "Dados desatualizados. Recarregue a página.")
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    "Dados desatualizados. Recarregue a página.",
  );

export const unitFormSchema = z.object({
  identification: z
    .string()
    .trim()
    .min(2, "A identificação deve ter pelo menos 2 caracteres.")
    .max(30, "A identificação deve ter no máximo 30 caracteres."),
  block: z
    .string()
    .trim()
    .max(30, "O bloco deve ter no máximo 30 caracteres."),
  floor: z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") {
        return true;
      }

      if (!/^-?\d+$/.test(value)) {
        return false;
      }

      const parsed = Number(value);

      return (
        Number.isSafeInteger(parsed) &&
        parsed >= -2147483648 &&
        parsed <= 2147483647
      );
    }, "Andar deve ser um número inteiro."),
  notes: z
    .string()
    .trim()
    .max(500, "As observações devem ter no máximo 500 caracteres."),
});

export type UnitFormInput = z.infer<typeof unitFormSchema>;

export const unitUpdateSchema = unitFormSchema.extend({
  id: z.string().uuid("Unidade inválida."),
  expectedUpdatedAt: dateStringSchema,
});

export type UnitUpdateInput = z.infer<typeof unitUpdateSchema>;

export const unitStatusActionSchema = z.object({
  id: z.string().uuid("Unidade inválida."),
  status: z.enum(UNIT_STATUSES, "Status de unidade inválido."),
  expectedUpdatedAt: dateStringSchema,
});

export type UnitStatusActionInput = z.infer<typeof unitStatusActionSchema>;

export const unitDeleteSchema = z.object({
  id: z.string().uuid("Unidade inválida."),
});

export type UnitDeleteInput = z.infer<typeof unitDeleteSchema>;

export type UnitActionErrorCode =
  | "VALIDATION"
  | "DUPLICATE"
  | "CONFLICT"
  | "NOT_FOUND"
  | "BLOCKED";

export type UnitActionResult<T = undefined> =
  | { success: true; message: string; data?: T }
  | {
      success: false;
      message: string;
      code?: UnitActionErrorCode;
      errors?: Record<string, string[]>;
    };

export type UnitFilters = {
  q: string;
  status: UnitStatusFilter;
};

export type UnitListItem = {
  id: string;
  block: string | null;
  identification: string;
  floor: number | null;
  notes: string | null;
  status: UnitStatus;
  residentCount: number;
  updatedAt: string;
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

export function parseUnitFilters(params: RawSearchParams): UnitFilters {
  const rawStatus = firstParam(params.status);
  const status: UnitStatusFilter =
    rawStatus === "ATIVA" || rawStatus === "INATIVA" ? rawStatus : "all";
  const q = firstParam(params.q).trim().slice(0, 100);

  return { q, status };
}
