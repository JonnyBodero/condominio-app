"use client";

import { useState, useTransition } from "react";
import {
  ArrowLeft,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Info,
  Pencil,
  Receipt,
  RotateCcw,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { UserRole } from "@/db/schema";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { FEE_STATUS_LABELS } from "@/lib/labels";

import { undoFeePaymentAction } from "../_actions/undo-fee-payment";
import type { FeeDetail } from "../schema";
import { FeeCancelDialog } from "./fee-cancel-dialog";
import { FeeFormDialog } from "./fee-form-dialog";
import { FeePaymentDialog } from "./fee-payment-dialog";
import {
  FeeSituationBadge,
  formatFeeCompetence,
  formatFeeUnitWithStatus,
} from "./fee-ui";

type FeeDetailContentProps = {
  detail: FeeDetail;
  role: UserRole;
};

function DetailItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

/** Detalhe da taxa com consulta para o morador e gestão para o administrador. */
export function FeeDetailContent({ detail, role }: FeeDetailContentProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isUndoOpen, setIsUndoOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isAdmin = role === "ADMIN";
  const unitLabel = formatFeeUnitWithStatus(
    detail.unitBlock,
    detail.unitIdentification,
    detail.unitStatus,
  );
  const competenceLabel = formatFeeCompetence(detail.competence);
  const dueDateLabel = formatDate(new Date(detail.dueDate));

  function handleConfirmUndo() {
    startTransition(async () => {
      try {
        const result = await undoFeePaymentAction({
          id: detail.id,
          expectedUpdatedAt: detail.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "CONFLICT" ||
            result.code === "NOT_FOUND" ||
            result.code === "INVALID_STATUS" ||
            result.code === "BLOCKED"
          ) {
            setIsUndoOpen(false);
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setIsUndoOpen(false);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível desfazer o pagamento. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <Link
        href="/taxas"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar para taxas
      </Link>

      <Card className="gap-0 py-0">
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                Taxa — {competenceLabel}
              </h1>
              <FeeSituationBadge situation={detail.situation} />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4" aria-hidden="true" />
                {unitLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden="true" />
                Competência {competenceLabel}
              </span>
            </div>
          </div>

          <dl className="grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <DetailItem label="Valor da taxa">
              <span className="text-base font-semibold">
                {formatCurrency(detail.amount)}
              </span>
            </DetailItem>
            <DetailItem label="Vencimento">{dueDateLabel}</DetailItem>
            <DetailItem label="Situação">
              {detail.situation === "VENCIDA"
                ? "Vencida (Pendente com vencimento anterior a hoje)"
                : FEE_STATUS_LABELS[detail.status]}
            </DetailItem>
          </dl>

          {detail.status === "PAGA" ? (
            <div className="space-y-2 border-t pt-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2
                  className="size-4 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                Pagamento
              </h2>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DetailItem label="Data do pagamento">
                  {detail.paidAt
                    ? formatDate(new Date(detail.paidAt))
                    : "Não informada"}
                </DetailItem>
                <DetailItem label="Valor pago">
                  {detail.paidAmount !== null
                    ? formatCurrency(detail.paidAmount)
                    : formatCurrency(detail.amount)}
                </DetailItem>
              </dl>
            </div>
          ) : null}

          {detail.notes ? (
            <div className="space-y-1.5 border-t pt-4">
              <h2 className="text-sm font-semibold">Observação</h2>
              <p className="rounded-md bg-muted/50 px-3 py-2 text-sm break-words whitespace-pre-wrap">
                {detail.notes}
              </p>
            </div>
          ) : null}

          {detail.status === "CANCELADA" && isAdmin ? (
            <div className="space-y-1.5 border-t pt-4">
              <h2 className="text-sm font-semibold">Cancelamento</h2>
              {detail.cancelReason ? (
                <p className="rounded-md bg-muted/50 px-3 py-2 text-sm break-words whitespace-pre-wrap">
                  {detail.cancelReason}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nenhum motivo informado.
                </p>
              )}
            </div>
          ) : null}

          {isAdmin ? (
            <div className="space-y-1 border-t pt-4 text-xs text-muted-foreground">
              <p>
                Cadastrada por {detail.createdByName ?? "usuário removido"} em{" "}
                {formatDateTime(new Date(detail.createdAt))}
              </p>
              <p>
                Última atualização em{" "}
                {formatDateTime(new Date(detail.updatedAt))}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {detail.status === "CANCELADA" ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          <Ban className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            Esta taxa está cancelada e em modo somente leitura. Ela não entra
            nos totais financeiros e não bloqueia a criação de uma nova taxa
            para a mesma unidade e competência.
          </p>
        </div>
      ) : null}

      {!isAdmin ? (
        <div
          role="note"
          className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            O pagamento e a baixa são registrados manualmente pelo
            administrador. Caso tenha dúvidas sobre esta taxa, procure a
            administração do condomínio.
          </p>
        </div>
      ) : null}

      {isAdmin && detail.status !== "CANCELADA" ? (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-5 py-4 sm:px-6">
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="size-4" aria-hidden="true" />
              Ações administrativas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5 sm:p-6">
            {detail.status === "PENDENTE" ? (
              <p className="text-sm text-muted-foreground">
                A taxa está pendente. Você pode editar valor, vencimento e
                observação, registrar o pagamento integral ou cancelar a taxa.
              </p>
            ) : (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Receipt
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                A taxa está paga. Para alterá-la ou cancelá-la, desfaça o
                pagamento primeiro.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {detail.status === "PENDENTE" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditOpen(true)}
                    disabled={isPending}
                  >
                    <Pencil aria-hidden="true" />
                    Editar taxa
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setIsPayOpen(true)}
                    disabled={isPending}
                  >
                    <CheckCircle2 aria-hidden="true" />
                    Registrar pagamento
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setIsCancelOpen(true)}
                    disabled={isPending}
                  >
                    <Ban aria-hidden="true" />
                    Cancelar taxa
                  </Button>
                </>
              ) : null}

              {detail.status === "PAGA" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsUndoOpen(true)}
                  disabled={isPending}
                >
                  <RotateCcw aria-hidden="true" />
                  Desfazer pagamento
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {isAdmin ? (
        <>
          <FeeFormDialog
            open={isEditOpen}
            onOpenChange={setIsEditOpen}
            fee={detail}
            units={[]}
          />

          <FeePaymentDialog
            open={isPayOpen}
            onOpenChange={setIsPayOpen}
            fee={detail}
          />

          <FeeCancelDialog
            open={isCancelOpen}
            onOpenChange={setIsCancelOpen}
            fee={detail}
          />

          <ConfirmDialog
            open={isUndoOpen}
            onOpenChange={setIsUndoOpen}
            title="Desfazer pagamento"
            description={`Tem certeza que deseja desfazer o pagamento da taxa de ${unitLabel} — competência ${competenceLabel}? A taxa voltará para Pendente e a data e o valor do pagamento serão removidos.`}
            confirmLabel="Desfazer pagamento"
            isPending={isPending}
            onConfirm={handleConfirmUndo}
          />
        </>
      ) : null}
    </div>
  );
}
