"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";

import { createFeeAction } from "../_actions/create-fee";
import { updateFeeAction } from "../_actions/update-fee";
import {
  feeFormSchema,
  formatAmountInput,
  formatDateInput,
  type FeeActionErrorCode,
  type FeeFormInput,
  type FeeListItem,
  type FeeUnitOption,
} from "../schema";
import {
  feeUnitOptionLabel,
  formatFeeCompetence,
  formatFeeUnitWithStatus,
} from "./fee-ui";

type FeeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fee: FeeListItem | null;
  units: FeeUnitOption[];
};

const FORM_FIELDS = [
  "unitId",
  "competence",
  "amount",
  "dueDate",
  "notes",
] as const;

type FormFieldName = (typeof FORM_FIELDS)[number];

function isFormField(name: string): name is FormFieldName {
  return (FORM_FIELDS as readonly string[]).includes(name);
}

function shouldRefreshOnError(code: FeeActionErrorCode | undefined) {
  return (
    code === "CONFLICT" ||
    code === "NOT_FOUND" ||
    code === "INVALID_STATUS" ||
    code === "BLOCKED"
  );
}

function getDefaultValues(fee: FeeListItem | null): FeeFormInput {
  return {
    unitId: fee?.unitId ?? "",
    competence: fee?.competence ?? "",
    amount: fee ? formatAmountInput(fee.amount) : "",
    dueDate: fee ? formatDateInput(new Date(fee.dueDate)) : "",
    notes: fee?.notes ?? "",
  };
}

/** Diálogo de criação/edição de taxa com validação e erros do servidor. */
export function FeeFormDialog(props: FeeFormDialogProps) {
  if (!props.open) {
    return null;
  }

  return <FeeFormDialogContent {...props} />;
}

function FeeFormDialogContent({
  onOpenChange,
  fee,
  units,
}: FeeFormDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const activeUnits = units.filter((unit) => unit.status === "ATIVA");
  const hasNoActiveUnits = !fee && activeUnits.length === 0;

  const form = useForm<FeeFormInput>({
    resolver: zodResolver(feeFormSchema),
    defaultValues: getDefaultValues(fee),
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handleFormSubmit(values: FeeFormInput) {
    if (hasNoActiveUnits) {
      return;
    }

    setServerError(null);

    startTransition(async () => {
      try {
        const result = fee
          ? await updateFeeAction({
              id: fee.id,
              amount: values.amount,
              dueDate: values.dueDate,
              notes: values.notes,
              expectedUpdatedAt: fee.updatedAt,
            })
          : await createFeeAction(values);

        if (!result.success) {
          setServerError(result.message);

          if (result.errors) {
            for (const [field, messages] of Object.entries(result.errors)) {
              const message = messages[0];

              if (isFormField(field) && message) {
                form.setError(field, { message });
              }
            }
          }

          if (shouldRefreshOnError(result.code)) {
            onOpenChange(false);
            router.refresh();
          }

          toast.error(result.message);
          return;
        }

        toast.success(result.message);
        onOpenChange(false);
        router.refresh();
      } catch {
        const message =
          "Não foi possível salvar a taxa. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{fee ? "Editar taxa" : "Nova taxa"}</DialogTitle>
          <DialogDescription>
            {fee
              ? "Altere valor, vencimento ou observação. Unidade e competência não podem ser alteradas."
              : "Informe a unidade ativa, a competência, o valor e o vencimento da taxa."}
          </DialogDescription>
        </DialogHeader>

        {hasNoActiveUnits ? (
          <div
            role="status"
            className="rounded-md border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
          >
            Nenhuma unidade ativa disponível para receber novas taxas. Ative ou
            cadastre uma unidade antes de criar taxas.
          </div>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleFormSubmit)}
            className="space-y-4"
            noValidate
          >
            {fee ? (
              <div className="grid gap-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                <p>
                  <span className="text-muted-foreground">Unidade:</span>{" "}
                  {formatFeeUnitWithStatus(
                    fee.unitBlock,
                    fee.unitIdentification,
                    fee.unitStatus,
                  )}
                </p>
                <p>
                  <span className="text-muted-foreground">Competência:</span>{" "}
                  {formatFeeCompetence(fee.competence)}
                </p>
                <p>
                  <span className="text-muted-foreground">Valor atual:</span>{" "}
                  {formatCurrency(fee.amount)}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="unitId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unidade</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={isSubmitting || activeUnits.length === 0}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Selecione a unidade" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {activeUnits.map((unit) => (
                            <SelectItem key={unit.id} value={unit.id}>
                              {feeUnitOptionLabel(unit)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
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
                    <FormDescription>
                      Valor positivo, com até duas casas decimais.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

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
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Observação (opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Ex.: Taxa condominial referente ao mês"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Até 500 caracteres. Visível para o morador no detalhe da
                    taxa.
                  </FormDescription>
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
              <Button
                type="submit"
                disabled={isSubmitting || hasNoActiveUnits}
              >
                {isSubmitting ? (
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                {fee ? "Salvar alterações" : "Criar taxa"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
