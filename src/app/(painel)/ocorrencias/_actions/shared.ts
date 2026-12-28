import "server-only";
import { revalidatePath } from "next/cache";

export const OCCURRENCE_CONFLICT_MESSAGE =
  "Esta ocorrência foi alterada por outra pessoa. Recarregue a página e tente novamente.";

export const OCCURRENCE_NOT_FOUND_MESSAGE =
  "Ocorrência não encontrada ou não autorizada.";

export function revalidateOccurrencePaths(id?: string) {
  revalidatePath("/ocorrencias");

  if (id) {
    revalidatePath(`/ocorrencias/${id}`);
  }

  revalidatePath("/painel");
}
