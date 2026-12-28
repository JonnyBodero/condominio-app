import {
  Building2,
  ClipboardList,
  Megaphone,
  TriangleAlert,
  Wallet,
} from "lucide-react";

import { formatCurrency, formatNumber, formatUnitLabel } from "@/lib/format";

import {
  getResidentOverdueFeesSummary,
  getResidentPendingFeesSummary,
} from "../_data-access/get-fees-summary";
import { getResidentOpenOccurrences } from "../_data-access/get-occurrences";
import { getResidentActiveUnits } from "../_data-access/get-resident-units";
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

const RESIDENT_SHORTCUTS: ShortcutItem[] = [
  {
    href: "/ocorrencias",
    label: "Ocorrências",
    description: "Abra ocorrências e acompanhe o andamento das solicitações.",
    icon: ClipboardList,
  },
  {
    href: "/taxas",
    label: "Taxas",
    description: "Consulte as taxas pendentes, vencidas e pagas das suas unidades.",
    icon: Wallet,
  },
  {
    href: "/avisos",
    label: "Avisos",
    description: "Leia os avisos publicados pelo condomínio.",
    icon: Megaphone,
  },
];

async function ResidentUnitsBlock() {
  const linkedUnits = await getResidentActiveUnits();

  return (
    <DashboardListCard
      title="Minhas unidades"
      description="Unidades ativas vinculadas ao seu perfil."
    >
      {linkedUnits.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Nenhuma unidade ativa vinculada"
          description="Seu perfil ainda não possui vínculo ativo com nenhuma unidade do condomínio. Se você acredita que isso é um engano, entre em contato com o administrador."
        />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {linkedUnits.map((unit) => (
            <li
              key={unit.id}
              className="inline-flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm"
            >
              <Building2
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="font-medium">
                {formatUnitLabel(unit.block, unit.identification)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardListCard>
  );
}

async function ResidentPendingFeesMetric() {
  const summary = await getResidentPendingFeesSummary();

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
          ? "Nenhuma taxa pendente nas suas unidades."
          : "Taxas das suas unidades ainda não pagas (inclui vencidas)."
      }
    />
  );
}

async function ResidentOverdueFeesMetric() {
  const summary = await getResidentOverdueFeesSummary();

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
          ? "Nenhuma taxa vencida nas suas unidades."
          : "Taxas pendentes das suas unidades com vencimento anterior a hoje."
      }
    />
  );
}

async function ResidentOccurrencesBlock() {
  const openOccurrences = await getResidentOpenOccurrences();

  return (
    <DashboardListCard
      title="Minhas ocorrências em aberto"
      description="Ocorrências que você abriu e ainda estão abertas ou em andamento."
      href="/ocorrencias"
    >
      <OccurrenceList
        occurrences={openOccurrences}
        empty={
          <EmptyState
            icon={ClipboardList}
            title="Nenhuma ocorrência em aberto ou em andamento"
            description="Quando você abrir uma ocorrência, ela aparecerá aqui para acompanhamento."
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
        emptyDescription="Quando o condomínio publicar um aviso, ele aparecerá aqui."
        emptyAction={{ href: "/avisos", label: "Ir para Avisos" }}
      />
    </DashboardListCard>
  );
}

/** Painel inicial do papel MORADOR, restrito às suas unidades e ocorrências. */
export function MoradorDashboard() {
  return (
    <div className="space-y-8">
      <section aria-label="Minhas unidades">
        <ListBlock
          title="Minhas unidades"
          description="Unidades ativas vinculadas ao seu perfil."
          errorMessage="Não foi possível carregar suas unidades."
          skeletonRows={2}
        >
          <ResidentUnitsBlock />
        </ListBlock>
      </section>

      <section aria-labelledby="resident-fees-heading" className="space-y-3">
        <h2 id="resident-fees-heading" className="text-base font-semibold">
          Minhas taxas
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <MetricBlock
            title="Taxas pendentes"
            errorMessage="Não foi possível carregar o indicador de taxas pendentes."
          >
            <ResidentPendingFeesMetric />
          </MetricBlock>
          <MetricBlock
            title="Taxas vencidas"
            errorMessage="Não foi possível carregar o indicador de taxas vencidas."
          >
            <ResidentOverdueFeesMetric />
          </MetricBlock>
        </div>
      </section>

      <section
        aria-labelledby="resident-shortcuts-heading"
        className="space-y-3"
      >
        <h2 id="resident-shortcuts-heading" className="text-base font-semibold">
          Atalhos
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {RESIDENT_SHORTCUTS.map((shortcut) => (
            <ShortcutLink key={shortcut.href} {...shortcut} />
          ))}
        </div>
      </section>

      <section aria-labelledby="resident-recent-heading" className="space-y-3">
        <h2 id="resident-recent-heading" className="text-base font-semibold">
          Acompanhamento e avisos
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <ListBlock
            title="Minhas ocorrências em aberto"
            description="Ocorrências que você abriu e ainda estão abertas ou em andamento."
            errorMessage="Não foi possível carregar suas ocorrências."
            skeletonRows={3}
          >
            <ResidentOccurrencesBlock />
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
