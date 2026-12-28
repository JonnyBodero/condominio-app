import type { ZodError } from "zod";

/**
 * Converte os problemas de validação do Zod em erros por campo, usando o
 * caminho completo do campo (ex.: `links.0.unitId`).
 */
export function toFieldErrors(error: ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "root";
    errors[key] = [...(errors[key] ?? []), issue.message];
  }

  return errors;
}
