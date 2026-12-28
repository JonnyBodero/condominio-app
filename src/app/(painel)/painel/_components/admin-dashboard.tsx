import {
  Building2,
  ClipboardList,
  Megaphone,
  TriangleAlert,
  Users,
  Wallet,
} from "lucide-react";

import { formatCurrency, formatNumber } from "@/lib/format";

import {
  getActiveResidentsCount,
  getActiveUnitsCount,
  getOpenOccurrencesCount,
} from "../_data-access/get-admin-metrics";
import {
  getOverdueFeesSummary,
  getPendingFeesSummary,
} from "../_data-access/get-fees-summary";
import { getValidPublishedNoticesCount } from "../_data-access/get-notices";
import { getAdminRecentOccurrences } from "../_data-access/get-occurrences";
import { ListBlock, MetricBlock } from "./block-shell";
import {
  DashboardListCard,
  EmptyState,
  MetricCard,
  OccurrenceList,
  ShortcutLink,
  type ShortcutItem,
} from "./dashboard-ui";
import { RecentNoticesList } from "./recent-notices-list";

const ADMIN_SHORTCUTS: ShortcutItem[] = [
  {
    href: "/unidades",
    label: "Unidades",
    description: "Cadastre e gerencie blocos, unidades e status.",
    icon: Building2,
  },
  {
    href: "/moradores",
    label: "Moradores",
    description: "Cadastre moradores, convites e vínculos com unidades.",
    icon: Users,
  },
  {
    href: "/avisos",
    label: "Avisos",
    description: "Publique avisos e acompanhe rascunhos e validade.",
    icon: Megaphone,
  },
  {
    href: "/ocorrencias",
    label: "Ocorrências",
    description: "Acompanhe, trie e resolva as ocorrências do condomínio.",
    icon: ClipboardList,
  },
  {
    href: "/taxas",
    label: "Taxas",
    description: "Gere taxas, registre pagamentos e acompanhe vencimentos.",
    icon: Wallet,
  },
];

async function ActiveUnitsMetric() {
  const total = await getActiveUnitsCount();

  return (
    <MetricCard
      title="Unidades ativas"
      value={formatNumber(total)}
      icon={Building2}
      href="/unidades"
      description={
        total === 0
          ? "Nenhuma unidade ativa. Cadastre a primeira unidade para começar."
          : "Unidades disponíveis para vínculos e geração de taxas."
      }
    />
  );
}

async function ActiveResidentsMetric() {
  const total = await getActiveResidentsCount();

  return (
    <MetricCard
      title="Moradores ativos"
      value={formatNumber(total)}
      icon={Users}
      href="/moradores"
      description={
        total === 0
          ? "Nenhum morador ativo. Cadastre moradores e vincule-os às unidades."
          : "Moradores com perfil ativo e acesso ao sistema."
      }
    />
  );
}

async function OpenOccurrencesMetric() {
  const total = await getOpenOccurrencesCount();

  return (
    <MetricCard
      title="Ocorrências abertas + em andamento"
      value={formatNumber(total)}
      icon={ClipboardList}
      href="/ocorrencias"
      description={
        total === 0
          ? "Nenhuma ocorrência aberta ou em andamento."
          : "Ocorrências aguardando atendimento ou em andamento."
      }
    />
  );
}

async function ValidNoticesMetric() {
  const total = await getValidPublishedNoticesCount();

  return (
    <MetricCard
      title="Avisos publicados vigentes"
      value={formatNumber(total)}
      icon={Megaphone}
      href="/avisos"
      description={
        total === 0
          ? "Nenhum aviso publicado vigente. Publique um aviso para os moradores."
          : "Avisos publicados dentro do prazo de validade."
      }
    />
  );
}

async function PendingFeesMetric() {
  const summary = await getPendingFeesSummary();

  return (
    <MetricCard
      title="Taxas pendentes"
      value={formatCurrency(summary.total)}
      detail={`${formatNumber(summary.count)} ${
        summary.count === 1 ? "taxa pendente" : "taxas pendentes"
      }`}
      icon={Wallet}
      href="/taxas"
      tone="warning"
      description={
        summary.count === 0
          ? "Nenhuma taxa pendente. Gere as taxas do condomínio na área de Taxas."
          : "Inclui taxas vencidas."
      }
    />
  );
}

async function OverdueFeesMetric() {
  const summary = await getOverdueFeesSummary();

  return (
    <MetricCard
      title="Taxas vencidas"
      value={formatCurrency(summary.total)}
      detail={`${formatNumber(summary.count)} ${
        summary.count === 1 ? "taxa vencida" : "taxas vencidas"
      }`}
      icon={TriangleAlert}
      href="/taxas"
      tone="destructive"
      description={
        summary.count === 0
          ? "Nenhuma taxa vencida no momento."
          : "Taxas pendentes com vencimento anterior a hoje."
      }
    />
  );
}

async function RecentOccurrencesBlock() {
  const recentOccurrences = await getAdminRecentOccurrences();

  return (
    <DashboardListCard
      title="Ocorrências atualizadas"
      description="As 5 ocorrências atualizadas mais recentemente."
      href="/ocorrencias"
    >
      <OccurrenceList
        occurrences={recentOccurrences}
        empty={
          <EmptyState
            icon={ClipboardList}
            title="Nenhuma ocorrência registrada"
            description="As ocorrências abertas por moradores ou pelo administrador aparecerão aqui."
            action={{ href: "/ocorrencias", label: "Ir para Ocorrências" }}
          />
        }
      />
    </DashboardListCard>
  );
}

function RecentNoticesBlock() {
  return (
    <DashboardListCard
      title="Últimos avisos"
      description="Avisos publicados vigentes mais recentes."
      href="/avisos"
    >
      <RecentNoticesList
        emptyTitle="Nenhum aviso publicado vigente"
        emptyDescription="Publique um aviso para que os moradores possam consultá-lo aqui."
        emptyAction={{ href: "/avisos", label: "Ir para Avisos" }}
      />
    </DashboardListCard>
  );
}

/** Painel inicial do papel ADMIN, com indicadores, atalhos e listas resumidas. */
export function AdminDashboard() {
  return (
    <div className="space-y-8">
      <section aria-labelledby="admin-overview-heading" className="space-y-3">
        <h2 id="admin-overview-heading" className="text-base font-semibold">
          Visão geral
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricBlock
            title="Unidades ativas"
            errorMessage="Não foi possível carregar o indicador de unidades."
          >
            <ActiveUnitsMetric />
          </MetricBlock>
          <MetricBlock
            title="Moradores ativos"
            errorMessage="Não foi possível carregar o indicador de moradores."
          >
            <ActiveResidentsMetric />
          </MetricBlock>
          <MetricBlock
            title="Ocorrências abertas + em andamento"
            errorMessage="Não foi possível carregar o indicador de ocorrências."
          >
            <OpenOccurrencesMetric />
          </MetricBlock>
          <MetricBlock
            title="Avisos publicados vigentes"
            errorMessage="Não foi possível carregar o indicador de avisos."
          >
            <ValidNoticesMetric />
          </MetricBlock>
          <MetricBlock
            title="Taxas pendentes"
            errorMessage="Não foi possível carregar o indicador de taxas pendentes."
          >
            <PendingFeesMetric />
          </MetricBlock>
          <MetricBlock
            title="Taxas vencidas"
            errorMessage="Não foi possível carregar o indicador de taxas vencidas."
          >
            <OverdueFeesMetric />
          </MetricBlock>
        </div>
      </section>

      <section aria-labelledby="admin-shortcuts-heading" className="space-y-3">
        <h2 id="admin-shortcuts-heading" className="text-base font-semibold">
          Atalhos
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_SHORTCUTS.map((shortcut) => (
            <ShortcutLink key={shortcut.href} {...shortcut} />
          ))}
        </div>
      </section>

      <section aria-labelledby="admin-recent-heading" className="space-y-3">
        <h2 id="admin-recent-heading" className="text-base font-semibold">
          Atividade recente
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <ListBlock
            title="Ocorrências atualizadas"
            description="As 5 ocorrências atualizadas mais recentemente."
            errorMessage="Não foi possível carregar as ocorrências recentes."
            skeletonRows={5}
          >
            <RecentOccurrencesBlock />
          </ListBlock>
          <ListBlock
            title="Últimos avisos"
            description="Avisos publicados vigentes mais recentes."
            errorMessage="Não foi possível carregar os avisos recentes."
            skeletonRows={4}
          >
            <RecentNoticesBlock />
          </ListBlock>
        </div>
      </section>
    </div>
  );
}
