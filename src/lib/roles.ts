import type { UserRole } from "@/db/schema";

/** ADMIN e FUNCIONARIO compartilham a operação de avisos e ocorrências. */
export function isStaffRole(role: UserRole): boolean {
  return role === "ADMIN" || role === "FUNCIONARIO";
}
