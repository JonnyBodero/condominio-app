"use server";

import { revalidatePath } from "next/cache";

import { invalidateCurrentSession } from "@/lib/session";

export type SignOutResult =
  | { success: true }
  | { success: false; message: string };

export async function signOutAction(): Promise<SignOutResult> {
  try {
    await invalidateCurrentSession();
    revalidatePath("/", "layout");

    return { success: true };
  } catch {
    return {
      success: false,
      message: "Não foi possível sair. Tente novamente.",
    };
  }
}
