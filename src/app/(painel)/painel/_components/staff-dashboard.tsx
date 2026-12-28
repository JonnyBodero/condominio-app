import { ClipboardList, Megaphone } from "lucide-react";

import { formatNumber } from "@/lib/format";

import { getOpenOccurrencesCount } from "../_data-access/get-admin-metrics";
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

const STAFF_SHORTCUTS: ShortcutItem[] = [
  {
    href: "/avisos",
    label: "Avisos",
    description: "Publique, edite e acompanhe os avisos do condomínio.",
    icon: Megaphone,
  },
  {
    href: "/ocorrencias",
    label: "Ocorrências",
    description: "Acompanhe, trie e resolva as ocorrências do condomínio.",
    icon: ClipboardList,
  },
];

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
            description="As ocorrências abertas por moradores ou pela equipe aparecerão aqui."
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

/** Painel operacional do FUNCIONARIO, focado em avisos e ocorrências. */
export function FuncionarioDashboard() {
  return (
    <div className="space-y-8">
      <section aria-labelledby="staff-overview-heading" className="space-y-3">
        <h2 id="staff-overview-heading" className="text-base font-semibold">
          Visão operacional
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>
      </section>

      <section aria-labelledby="staff-shortcuts-heading" className="space-y-3">
        <h2 id="staff-shortcuts-heading" className="text-base font-semibold">
          Atalhos
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {STAFF_SHORTCUTS.map((shortcut) => (
            <ShortcutLink key={shortcut.href} {...shortcut} />
          ))}
        </div>
      </section>

      <section aria-labelledby="staff-recent-heading" className="space-y-3">
        <h2 id="staff-recent-heading" className="text-base font-semibold">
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
