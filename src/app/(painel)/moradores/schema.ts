import { z } from "zod";

import type {
  ResidentLinkType,
  UnitStatus,
  UserStatus,
} from "@/db/schema";

export const RESIDENT_STATUS_FILTERS = [
  "all",
  "CONVITE_PENDENTE",
  "ATIVO",
  "INATIVO",
] as const;
export type ResidentStatusFilter = (typeof RESIDENT_STATUS_FILTERS)[number];

export const RESIDENT_LINK_TYPES = [
  "PROPRIETARIO",
  "LOCATARIO",
  "RESPONSAVEL",
] as const;

export const RESIDENT_CREATE_MODES = ["INVITE", "PASSWORD"] as const;
export type ResidentCreateMode = (typeof RESIDENT_CREATE_MODES)[number];

const residentPasswordField = z
  .string()
  .max(72, "A senha deve ter no máximo 72 caracteres.");

function addPasswordValidationIssue(
  data: { mode: ResidentCreateMode; password?: string },
  ctx: z.RefinementCtx,
): void {
  if (data.mode !== "PASSWORD") {
    return;
  }

  if (!data.password || data.password.length < 8) {
    ctx.addIssue({
      code: "custom",
      path: ["password"],
      message: "Informe uma senha com pelo menos 8 caracteres.",
    });
  }
}

const dateStringSchema = z
  .string()
  .min(1, "Dados desatualizados. Recarregue a página.")
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    "Dados desatualizados. Recarregue a página.",
  );

function isValidBrazilianPhone(value: string): boolean {
  if (!/^[0-9\s()+-]+$/.test(value)) {
    return false;
  }

  const digits = value.replace(/\D/g, "");

  if (digits.length === 10 || digits.length === 11) {
    return !digits.startsWith("0");
  }

  if (
    (digits.length === 12 || digits.length === 13) &&
    digits.startsWith("55")
  ) {
    return true;
  }

  return false;
}

const residentNameField = z
  .string()
  .trim()
  .min(2, "O nome deve ter pelo menos 2 caracteres.")
  .max(120, "O nome deve ter no máximo 120 caracteres.");

const residentEmailField = z
  .string()
  .trim()
  .min(1, "Informe o e-mail.")
  .email("Informe um e-mail válido.")
  .max(254, "O e-mail deve ter no máximo 254 caracteres.");

const residentPhoneField = z
  .string()
  .trim()
  .max(20, "O telefone deve ter no máximo 20 caracteres.")
  .refine(
    (value) => value === "" || isValidBrazilianPhone(value),
    "Informe um telefone válido com DDD.",
  );

export const residentLinkSchema = z.object({
  unitId: z.string().uuid("Selecione uma unidade."),
  linkType: z.enum(RESIDENT_LINK_TYPES, "Selecione o tipo de vínculo."),
});

export type ResidentLinkInput = z.infer<typeof residentLinkSchema>;

function findDuplicateLinkIndex(
  links: { unitId: string; linkType: ResidentLinkType }[] | undefined,
): number | null {
  if (!links) {
    return null;
  }

  const seen = new Set<string>();

  for (const [index, link] of links.entries()) {
    const key = `${link.unitId}:${link.linkType}`;

    if (seen.has(key)) {
      return index;
    }

    seen.add(key);
  }

  return null;
}

export const residentCreateFormSchema = z
  .object({
    name: residentNameField,
    email: residentEmailField,
    phone: residentPhoneField,
    mode: z.enum(RESIDENT_CREATE_MODES),
    password: residentPasswordField.optional(),
    links: z
      .array(residentLinkSchema)
      .max(50, "Informe no máximo 50 vínculos."),
  })
  .superRefine((data, ctx) => {
    addPasswordValidationIssue(data, ctx);

    const duplicateIndex = findDuplicateLinkIndex(data.links);

    if (duplicateIndex !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["links", duplicateIndex, "linkType"],
        message:
          "Não repita o mesmo tipo de vínculo para a mesma unidade.",
      });
    }
  });

export type ResidentCreateFormInput = z.infer<
  typeof residentCreateFormSchema
>;

export const residentCreateSchema = z
  .object({
    name: residentNameField,
    email: residentEmailField,
    phone: residentPhoneField.optional(),
    mode: z.enum(RESIDENT_CREATE_MODES).default("INVITE"),
    password: residentPasswordField.optional(),
    links: z
      .array(residentLinkSchema)
      .max(50, "Informe no máximo 50 vínculos.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    addPasswordValidationIssue(data, ctx);

    const duplicateIndex = findDuplicateLinkIndex(data.links);

    if (duplicateIndex !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["links", duplicateIndex, "linkType"],
        message:
          "Não repita o mesmo tipo de vínculo para a mesma unidade.",
      });
    }
  });

export type ResidentCreateInput = z.infer<typeof residentCreateSchema>;

export const residentEditFormSchema = z.object({
  name: residentNameField,
  email: residentEmailField,
  phone: residentPhoneField,
});

export type ResidentEditFormInput = z.infer<typeof residentEditFormSchema>;

export const residentUpdateSchema = residentEditFormSchema.extend({
  id: z.string().uuid("Morador inválido."),
  expectedUpdatedAt: dateStringSchema,
});

export type ResidentUpdateInput = z.infer<typeof residentUpdateSchema>;

export const addResidentLinkSchema = z.object({
  residentId: z.string().uuid("Morador inválido."),
  unitId: z.string().uuid("Selecione uma unidade."),
  linkType: z.enum(RESIDENT_LINK_TYPES, "Selecione o tipo de vínculo."),
});

export type AddResidentLinkInput = z.infer<typeof addResidentLinkSchema>;

export const removeResidentLinkSchema = z.object({
  id: z.string().uuid("Vínculo inválido."),
});

export type RemoveResidentLinkInput = z.infer<
  typeof removeResidentLinkSchema
>;

export const residentIdSchema = z.object({
  id: z.string().uuid("Morador inválido."),
});

export type ResidentIdInput = z.infer<typeof residentIdSchema>;

export const residentStatusActionSchema = z.object({
  id: z.string().uuid("Morador inválido."),
  expectedUpdatedAt: dateStringSchema,
});

export type ResidentStatusActionInput = z.infer<
  typeof residentStatusActionSchema
>;

export type ResidentActionErrorCode =
  | "VALIDATION"
  | "CONFLICT"
  | "NOT_FOUND"
  | "DUPLICATE"
  | "INVALID_STATUS"
  | "INVITE_FAILED"
  | "CREATE_FAILED"
  | "BLOCKED";

export type ResidentActionResult<T = undefined> =
  | { success: true; message: string; data?: T }
  | {
      success: false;
      message: string;
      code?: ResidentActionErrorCode;
      errors?: Record<string, string[]>;
    };

export type ResidentFilters = {
  q: string;
  status: ResidentStatusFilter;
  unitId: string | null;
};

export type ResidentLinkItem = {
  id: string;
  unitId: string;
  linkType: ResidentLinkType;
  unitBlock: string | null;
  unitIdentification: string;
  unitStatus: UnitStatus;
};

export type ResidentListItem = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  updatedAt: string;
  links: ResidentLinkItem[];
};

export type UnitOption = {
  id: string;
  block: string | null;
  identification: string;
  status: UnitStatus;
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

export function parseResidentFilters(
  params: RawSearchParams,
): ResidentFilters {
  const rawStatus = firstParam(params.status);
  const status: ResidentStatusFilter =
    rawStatus === "CONVITE_PENDENTE" ||
    rawStatus === "ATIVO" ||
    rawStatus === "INATIVO"
      ? rawStatus
      : "all";
  const q = firstParam(params.q).trim().slice(0, 100);
  const rawUnit = firstParam(params.unit).trim();
  const parsedUnit = z.string().uuid().safeParse(rawUnit);

  return {
    q,
    status,
    unitId: parsedUnit.success ? parsedUnit.data : null,
  };
}
