"use server";

import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { normalizeEmail } from "@/lib/auth-errors";
import { isUniqueViolation } from "@/lib/db-errors";
import { hashPassword } from "@/lib/password";
import { requireAdminFresh } from "@/lib/session";
import { toFieldErrors } from "@/lib/zod-errors";

import {
  userCreateSchema,
  type UserActionResult,
  type UserCreateInput,
} from "../schema";
import {
  revalidateUserPaths,
  USER_EMAIL_EXISTS_MESSAGE,
  USER_INVITE_NOT_CONFIGURED_MESSAGE,
} from "./shared";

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

  if (validation.data.mode !== "PASSWORD") {
    return {
      success: false,
      message: USER_INVITE_NOT_CONFIGURED_MESSAGE,
      code: "INVITE_FAILED",
    };
  }

  const name = validation.data.name.trim();
  const email = normalizeEmail(validation.data.email);
  const role = validation.data.role;
  const password = validation.data.password;
  const database = getDb();

  if (!password || password.length < 8) {
    return {
      success: false,
      message: "Verifique os campos informados.",
      code: "VALIDATION",
      errors: {
        password: ["Informe uma senha com pelo menos 8 caracteres."],
      },
    };
  }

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

    const passwordHash = await hashPassword(password);

    try {
      await database.insert(profiles).values({
        id: randomUUID(),
        name,
        email,
        passwordHash,
        phone: null,
        role,
        status: "ATIVO",
      });
    } catch (databaseError) {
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
        code: "CREATE_FAILED",
      };
    }

    revalidateUserPaths();

    return {
      success: true,
      message: "Usuário criado com acesso ativo.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar o usuário. Tente novamente.",
      code: "CREATE_FAILED",
    };
  }
}
