"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type SignOutResult =
  | { success: true }
  | { success: false; message: string };

export async function signOutAction(): Promise<SignOutResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return {
        success: false,
        message: "Não foi possível sair. Tente novamente.",
      };
    }

    revalidatePath("/", "layout");

    return { success: true };
  } catch {
    return {
      success: false,
      message: "Não foi possível sair. Tente novamente.",
    };
  }
}
