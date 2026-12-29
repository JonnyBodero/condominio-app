"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { createUserSession } from "@/lib/session-create";
import { signInSchema, type SignInInput } from "../schema";

const signInActionSchema = signInSchema.extend({
  next: z.string().optional(),
});

export type SignInFieldErrors = Partial<Record<keyof SignInInput, string[]>>;

export type SignInResult =
  | { success: true; redirectTo: string }
  | { success: false; message: string; errors?: SignInFieldErrors };

const DEFAULT_REDIRECT = "/painel";

function getSafeRedirectPath(next: string | undefined): string {
  if (!next || next.length > 500) {
    return DEFAULT_REDIRECT;
  }

  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\")
  ) {
    return DEFAULT_REDIRECT;
  }

  if (/[\u0000-\u001F\u007F]/.test(next)) {
    return DEFAULT_REDIRECT;
  }

  if (
    next === "/" ||
    next === "/login" ||
    next.startsWith("/login?") ||
    next.startsWith("/login/") ||
    next === "/auth" ||
    next.startsWith("/auth/")
  ) {
    return DEFAULT_REDIRECT;
  }

  return next;
}

export async function signInAction(
  input: SignInInput & { next?: string },
): Promise<SignInResult> {
  const validation = signInActionSchema.safeParse(input);

  if (!validation.success) {
    const errors: SignInFieldErrors = {};

    for (const issue of validation.error.issues) {
      const field = issue.path[0];
      if (field === "email" || field === "password") {
        errors[field] = [...(errors[field] ?? []), issue.message];
      }
    }

    return {
      success: false,
      message: "Verifique os campos informados.",
      errors,
    };
  }

  const email = validation.data.email.toLowerCase();

  let profile: { id: string; passwordHash: string | null; status: string } | undefined;

  try {
    const database = getDb();
    [profile] = await database
      .select({
        id: profiles.id,
        passwordHash: profiles.passwordHash,
        status: profiles.status,
      })
      .from(profiles)
      .where(sql`lower(${profiles.email}) = ${email}`)
      .limit(1);
  } catch {
    return {
      success: false,
      message:
        "Não foi possível entrar. Verifique sua conexão e tente novamente.",
    };
  }

  let passwordValid = false;

  try {
    passwordValid = await verifyPassword(
      validation.data.password,
      profile?.passwordHash,
    );
  } catch {
    passwordValid = false;
  }

  if (!profile || !passwordValid) {
    return {
      success: false,
      message: "E-mail ou senha inválidos.",
    };
  }

  if (profile.status !== "ATIVO") {
    return {
      success: false,
      message:
        "Acesso não autorizado. Seu perfil está inativo ou não foi encontrado.",
    };
  }

  try {
    await createUserSession(profile.id);
  } catch {
    return {
      success: false,
      message: "Não foi possível entrar. Tente novamente.",
    };
  }

  revalidatePath("/", "layout");

  return {
    success: true,
    redirectTo: getSafeRedirectPath(validation.data.next),
  };
}
