"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { resolveProfileForSignIn } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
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

  let supabase: Awaited<ReturnType<typeof createClient>>;

  try {
    supabase = await createClient();
  } catch {
    return {
      success: false,
      message: "Não foi possível entrar. Tente novamente.",
    };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: validation.data.email.toLowerCase(),
      password: validation.data.password,
    });

    if (error || !data.user) {
      return {
        success: false,
        message: "E-mail ou senha inválidos.",
      };
    }

    let hasActiveProfile = false;

    try {
      const profile = await resolveProfileForSignIn(data.user.id);
      hasActiveProfile = profile !== null;
    } catch {
      await supabase.auth.signOut().catch(() => undefined);

      return {
        success: false,
        message: "Não foi possível validar seu acesso. Tente novamente.",
      };
    }

    if (!hasActiveProfile) {
      await supabase.auth.signOut().catch(() => undefined);

      return {
        success: false,
        message:
          "Acesso não autorizado. Seu perfil está inativo ou não foi encontrado.",
      };
    }
  } catch {
    return {
      success: false,
      message:
        "Não foi possível entrar. Verifique sua conexão e tente novamente.",
    };
  }

  revalidatePath("/", "layout");

  return {
    success: true,
    redirectTo: getSafeRedirectPath(validation.data.next),
  };
}
