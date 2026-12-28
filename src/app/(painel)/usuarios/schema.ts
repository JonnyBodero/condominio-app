import { z } from "zod";

import type { UserRole, UserStatus } from "@/db/schema";

export const MANAGED_USER_ROLES = [
  "ADMIN",
  "FUNCIONARIO",
  "MORADOR",
] as const satisfies readonly UserRole[];

export const USER_CREATE_MODES = ["INVITE", "PASSWORD"] as const;
export type UserCreateMode = (typeof USER_CREATE_MODES)[number];

const dateStringSchema = z
  .string()
  .min(1, "Dados desatualizados. Recarregue a página.")
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    "Dados desatualizados. Recarregue a página.",
  );

const userNameField = z
  .string()
  .trim()
  .min(2, "O nome deve ter pelo menos 2 caracteres.")
  .max(120, "O nome deve ter no máximo 120 caracteres.");

const userEmailField = z
  .string()
  .trim()
  .min(1, "Informe o e-mail.")
  .email("Informe um e-mail válido.")
  .max(254, "O e-mail deve ter no máximo 254 caracteres.");

const userPasswordField = z
  .string()
  .max(72, "A senha deve ter no máximo 72 caracteres.");

function addPasswordValidationIssue(
  data: { mode: UserCreateMode; password?: string },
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

export const userCreateFormSchema = z
  .object({
    name: userNameField,
    email: userEmailField,
    role: z.enum(MANAGED_USER_ROLES, "Selecione um papel."),
    mode: z.enum(USER_CREATE_MODES),
    password: userPasswordField.optional(),
  })
  .superRefine(addPasswordValidationIssue);

export type UserCreateFormInput = z.infer<typeof userCreateFormSchema>;

export const userCreateSchema = z
  .object({
    name: userNameField,
    email: userEmailField,
    role: z
      .enum(MANAGED_USER_ROLES, "Selecione um papel.")
      .default("MORADOR"),
    mode: z.enum(USER_CREATE_MODES).default("INVITE"),
    password: userPasswordField.optional(),
  })
  .superRefine(addPasswordValidationIssue);

export type UserCreateInput = z.infer<typeof userCreateSchema>;

export const userRoleFormSchema = z.object({
  role: z.enum(MANAGED_USER_ROLES, "Selecione um papel."),
});

export type UserRoleFormInput = z.infer<typeof userRoleFormSchema>;

export const userRoleUpdateSchema = userRoleFormSchema.extend({
  id: z.string().uuid("Usuário inválido."),
  expectedUpdatedAt: dateStringSchema,
});

export type UserRoleUpdateInput = z.infer<typeof userRoleUpdateSchema>;

export const userStatusActionSchema = z.object({
  id: z.string().uuid("Usuário inválido."),
  expectedUpdatedAt: dateStringSchema,
});

export type UserStatusActionInput = z.infer<typeof userStatusActionSchema>;

export const userIdSchema = z.object({
  id: z.string().uuid("Usuário inválido."),
});

export type UserIdInput = z.infer<typeof userIdSchema>;

export type UserActionErrorCode =
  | "VALIDATION"
  | "CONFLICT"
  | "NOT_FOUND"
  | "DUPLICATE"
  | "INVALID_STATUS"
  | "INVITE_FAILED"
  | "CREATE_FAILED"
  | "BLOCKED"
  | "FORBIDDEN";

export type UserActionResult<T = undefined> =
  | { success: true; message: string; data?: T }
  | {
      success: false;
      message: string;
      code?: UserActionErrorCode;
      errors?: Record<string, string[]>;
    };

export type UserListItem = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  updatedAt: string;
};

export type UsersPageData = {
  currentUserId: string;
  users: UserListItem[];
};
