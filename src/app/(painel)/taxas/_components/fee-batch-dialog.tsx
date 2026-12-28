"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Layers, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { formatCurrency, formatDate } from "@/lib/format";

import { createBatchFeesAction } from "../_actions/create-batch-fees";
import { previewBatchFeesAction } from "../_actions/preview-batch-fees";
import {
  feeBatchFormSchema,
  parseDateOnly,
  type FeeBatchFormInput,
  type FeeBatchPreview,
  type FeeBatchSummary,
  type FeeUnitOption,
} from "../schema";
import { feeUnitOptionLabel, formatFeeCompetence } from "./fee-ui";

type FeeBatchDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type BatchStep = "form" | "preview" | "done";

const EMPTY_VALUES: FeeBatchFormInput = {
  competence: "",
  amount: "",
  dueDate: "",
};

function formatPreviewDueDate(value: string): string {
  const date = parseDateOnly(value);

  return date ? formatDate(date) : value;
}

function UnitPreviewList({
  units,
  emptyLabel,
}: {
  units: FeeUnitOption[];
  emptyLabel: string;
}) {
  if (units.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  return (
    <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border bg-muted/20 p-2 text-sm">
      {units.map((unit) => (
        <li key={unit.id} className="break-words">
          {feeUnitOptionLabel(unit)}
        </li>
      ))}
    </ul>
  );
}

/** Diálogo de geração de taxas em lote com prévia e confirmação. */
export function FeeBatchDialog(props: FeeBatchDialogProps) {
  if (!props.open) {
    return null;
  }

  return <FeeBatchDialogContent {...props} />;
}

function FeeBatchDialogContent({ onOpenChange }: FeeBatchDialogProps) {
  const router = useRouter();
  const [step, setStep] = useState<BatchStep>("form");
  const [preview, setPreview] = useState<FeeBatchPreview | null>(null);
  const [summary, setSummary] = useState<FeeBatchSummary | null>(null);
  const [submittedValues, setSubmittedValues] =
    useState<FeeBatchFormInput | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<FeeBatchFormInput>({
    resolver: zodResolver(feeBatchFormSchema),
    defaultValues: EMPTY_VALUES,
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handlePreview(values: FeeBatchFormInput) {
    setServerError(null);
    setSubmittedValues(values);

    startTransition(async () => {
      try {
        const result = await previewBatchFeesAction(values);

        if (!result.success) {
          setServerError(result.message);

          if (result.errors) {
            for (const [field, messages] of Object.entries(result.errors)) {
              const message = messages[0];

              if (
                message &&
                (field === "competence" ||
                  field === "amount" ||
                  field === "dueDate")
              ) {
                form.setError(field, { message });
              }
            }
          }

          toast.error(result.message);
          return;
        }

        if (!result.data) {
          toast.error("Não foi possível gerar a prévia do lote.");
          return;
        }

        setPreview(result.data);
        setStep("preview");
      } catch {
        const message =
          "Não foi possível gerar a prévia do lote. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  function handleConfirmBatch() {
    if (!submittedValues || !preview) {
      return;
    }

    setServerError(null);

    startTransition(async () => {
      try {
        const result = await createBatchFeesAction(submittedValues);

        if (!result.success) {
          setServerError(result.message);
          toast.error(result.message);
          return;
        }

        if (result.data) {
          setSummary(result.data);
        }

        toast.success(result.message);
        setStep("done");
        router.refresh();
      } catch {
        const message =
          "Não foi possível gerar as taxas em lote. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  function handleBackToForm() {
    setServerError(null);
    setStep("form");
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Gerar taxas em lote</DialogTitle>
          <DialogDescription>
            Gere taxas para todas as unidades ativas sem taxa não cancelada na
            competência informada. A prévia mostra o que será criado e ignorado.
          </DialogDescription>
        </DialogHeader>

        {step === "form" ? (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handlePreview)}
              className="space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="competence"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Competência (mês/ano)</FormLabel>
                      <FormControl>
                        <Input
                          type="month"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor (R$)</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="Ex.: 350,00"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vencimento</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        disabled={isSubmitting}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {serverError ? (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {serverError}
                </div>
              ) : null}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Layers aria-hidden="true" />
                  )}
                  Gerar prévia
                </Button>
              </DialogFooter>
            </form>
          </Form>
        ) : null}

        {step === "preview" && preview ? (
          <div className="space-y-4">
            <div className="grid gap-1 rounded-md border bg-muted/30 px-3 py-2 text-sm sm:grid-cols-3">
              <p>
                <span className="text-muted-foreground">Competência:</span>{" "}
                {formatFeeCompetence(preview.competence)}
              </p>
              <p>
                <span className="text-muted-foreground">Valor:</span>{" "}
                {formatCurrency(preview.amount)}
              </p>
              <p>
                <span className="text-muted-foreground">Vencimento:</span>{" "}
                {formatPreviewDueDate(preview.dueDate)}
              </p>
            </div>

            {preview.eligibleUnits.length === 0 ? (
              <div
                role="status"
                className="rounded-md border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
              >
                Nenhuma unidade ativa elegível para esta competência. Nenhuma
                taxa será criada.
              </div>
            ) : null}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium">
                  Serão criadas ({preview.eligibleUnits.length})
                </h3>
                <UnitPreviewList
                  units={preview.eligibleUnits}
                  emptyLabel="Nenhuma unidade ativa elegível."
                />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-sm font-medium">
                  Ativas ignoradas ({preview.ignoredUnits.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Já possuem taxa não cancelada nesta competência.
                </p>
                <UnitPreviewList
                  units={preview.ignoredUnits}
                  emptyLabel="Nenhuma unidade ativa ignorada."
                />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-sm font-medium">
                  Inativas não elegíveis ({preview.inactiveUnits.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Unidades inativas não recebem taxas em lote.
                </p>
                <UnitPreviewList
                  units={preview.inactiveUnits}
                  emptyLabel="Nenhuma unidade inativa."
                />
              </div>
            </div>

            {serverError ? (
              <div
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleBackToForm}
                disabled={isSubmitting}
              >
                Voltar
              </Button>
              <Button
                type="button"
                onClick={handleConfirmBatch}
                disabled={
                  isSubmitting || preview.eligibleUnits.length === 0
                }
              >
                {isSubmitting ? (
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Layers aria-hidden="true" />
                )}
                Confirmar geração
              </Button>
            </DialogFooter>
          </div>
        ) : null}

        {step === "done" ? (
          <div className="space-y-4">
            <div className="rounded-md border bg-muted/30 px-3 py-3 text-sm">
              {summary ? (
                <dl className="grid gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <dt>Taxas criadas</dt>
                    <dd className="font-semibold">{summary.createdCount}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Unidades ativas ignoradas</dt>
                    <dd className="font-semibold">{summary.ignoredCount}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Unidades inativas não elegíveis</dt>
                    <dd className="font-semibold">{summary.inactiveCount}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Competência</dt>
                    <dd className="font-semibold">
                      {formatFeeCompetence(summary.competence)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p>Geração concluída.</p>
              )}
            </div>

            <DialogFooter>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                Fechar
              </Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
