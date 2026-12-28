import "server-only";
import { revalidatePath } from "next/cache";

export const FEE_CONFLICT_MESSAGE =
  "Esta taxa foi alterada por outra pessoa. Recarregue a página e tente novamente.";

export const FEE_DUPLICATE_MESSAGE =
  "Já existe uma taxa não cancelada para esta unidade nesta competência.";

export const FEE_PAID_BLOCK_MESSAGE =
  "Taxas pagas precisam ter o pagamento desfeito antes de serem alteradas ou canceladas.";

export const FEE_BATCH_CONFLICT_MESSAGE =
  "Algumas taxas já foram criadas por outra pessoa. Revise a prévia e tente novamente.";

export function normalizeFeeNotes(notes: string | undefined): string | null {
  const trimmed = notes?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

export function normalizeCancelReason(
  reason: string | undefined,
): string | null {
  const trimmed = reason?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

export function revalidateFeePaths(id?: string) {
  revalidatePath("/taxas");

  if (id) {
    revalidatePath(`/taxas/${id}`);
  }

  revalidatePath("/painel");
}
