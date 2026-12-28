"use server";

import { sql } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import {
  classifyAuthEmailError,
  getAuthEmailErrorMessage,
  getAuthUserCreateErrorMessage,
  isEmailAlreadyRegisteredError,
  normalizeEmail,
} from "@/lib/auth-errors";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireAdminFresh } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  userCreateSchema,
  type UserActionResult,
  type UserCreateInput,
} from "../schema";
import { revalidateUserPaths, USER_EMAIL_EXISTS_MESSAGE } from "./shared";

export async function createUserAction(
  input: UserCreateInput,
): Promise<UserActionResult> {
  await requireAdminFresh();

  const validation = userCreateSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: toFieldErrors(validation.error),
    };
  }

  const name = validation.data.name.trim();
  const email = normalizeEmail(validation.data.email);
  const role = validation.data.role;
  const mode = validation.data.mode;
  const password = validation.data.password;
  const database = getDb();
  const createFailureMessage =
    mode === "PASSWORD"
      ? "Não foi possível criar o usuário. Tente novamente."
      : "Não foi possível enviar o convite. Tente novamente.";

  try {
    const [existingProfile] = await database
      .select({ id: profiles.id })
      .from(profiles)
      .where(sql`lower(${profiles.email}) = ${email}`)
      .limit(1);

    if (existingProfile) {
      return {
        success: false,
        message: "Verifique os campos informados.",
        code: "DUPLICATE",
        errors: { email: [USER_EMAIL_EXISTS_MESSAGE] },
      };
    }

    const supabaseAdmin = createAdminClient();
    let authUserId: string;
    let status: "ATIVO" | "CONVITE_PENDENTE";

    if (mode === "PASSWORD") {
      if (!password) {
        return {
          success: false,
          message: "Verifique os campos informados.",
          code: "VALIDATION",
          errors: {
            password: ["Informe uma senha com pelo menos 8 caracteres."],
          },
        };
      }

      const { data: createData, error: createError } =
        await supabaseAdmin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { name },
        });

      if (createError || !createData.user) {
        if (isEmailAlreadyRegisteredError(createError)) {
          return {
            success: false,
            message: "Verifique os campos informados.",
            code: "DUPLICATE",
            errors: { email: [USER_EMAIL_EXISTS_MESSAGE] },
          };
        }

        const createMessage = getAuthUserCreateErrorMessage(createError);
        const errorCode = (createError?.code ?? "").toLowerCase();

        if (errorCode.includes("weak_password")) {
          return {
            success: false,
            message: createMessage,
            code: "VALIDATION",
            errors: { password: [createMessage] },
          };
        }

        if (classifyAuthEmailError(createError) === "invalid_email") {
          return {
            success: false,
            message: createMessage,
            code: "VALIDATION",
            errors: { email: [createMessage] },
          };
        }

        return {
          success: false,
          message: createMessage,
          code: "CREATE_FAILED",
        };
      }

      authUserId = createData.user.id;
      status = "ATIVO";
    } else {
      const { data: inviteData, error: inviteError } =
        await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
          data: { name },
        });

      if (inviteError || !inviteData.user) {
        if (isEmailAlreadyRegisteredError(inviteError)) {
          return {
            success: false,
            message: "Verifique os campos informados.",
            code: "DUPLICATE",
            errors: { email: [USER_EMAIL_EXISTS_MESSAGE] },
          };
        }

        const inviteMessage = getAuthEmailErrorMessage(inviteError);

        if (classifyAuthEmailError(inviteError) === "invalid_email") {
          return {
            success: false,
            message: inviteMessage,
            code: "INVITE_FAILED",
            errors: { email: [inviteMessage] },
          };
        }

        return {
          success: false,
          message: inviteMessage,
          code: "INVITE_FAILED",
        };
      }

      authUserId = inviteData.user.id;
      status = "CONVITE_PENDENTE";
    }

    try {
      await database.insert(profiles).values({
        id: authUserId,
        name,
        email,
        phone: null,
        role,
        status,
      });
    } catch (databaseError) {
      await supabaseAdmin.auth.admin
        .deleteUser(authUserId)
        .catch(() => undefined);

      if (isUniqueViolation(databaseError)) {
        return {
          success: false,
          message: "Verifique os campos informados.",
          code: "DUPLICATE",
          errors: { email: [USER_EMAIL_EXISTS_MESSAGE] },
        };
      }

      return {
        success: false,
        message: "Não foi possível cadastrar o usuário. Tente novamente.",
      };
    }

    revalidateUserPaths();

    return {
      success: true,
      message:
        mode === "PASSWORD"
          ? "Usuário criado com acesso ativo."
          : "Convite enviado com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: createFailureMessage,
      code: mode === "PASSWORD" ? "CREATE_FAILED" : "INVITE_FAILED",
    };
  }
}
