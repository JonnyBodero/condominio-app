import { ROLE_LABELS } from "@/lib/labels";
import { requireAuth } from "@/lib/session";

import { AdminDashboard } from "./admin-dashboard";
import { FuncionarioDashboard } from "./staff-dashboard";
import { MoradorDashboard } from "./morador-dashboard";

/**
 * Conteúdo do painel inicial: valida a sessão/papel no servidor e renderiza a
 * saudação e o conjunto de blocos adequado ao usuário autenticado.
 * Deve ser renderizado dentro de um limite `<Suspense>`.
 */
export async function DashboardContent() {
  const user = await requireAuth();
  const roleLabel = ROLE_LABELS[user.role];

  return (
    <div className="space-y-8">
      <section aria-labelledby="dashboard-greeting" className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1
            id="dashboard-greeting"
            className="text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            Olá, {user.name}
          </h1>
          <span className="inline-flex items-center rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            {roleLabel}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {user.role === "ADMIN"
            ? "Aqui está o resumo do condomínio e os atalhos para a gestão."
            : user.role === "FUNCIONARIO"
              ? "Acompanhe a operação diária de avisos e ocorrências do condomínio."
              : "Acompanhe suas unidades, taxas, ocorrências e avisos do condomínio."}
        </p>
      </section>

      {user.role === "ADMIN" ? (
        <AdminDashboard />
      ) : user.role === "FUNCIONARIO" ? (
        <FuncionarioDashboard />
      ) : (
        <MoradorDashboard />
      )}
    </div>
  );
}
