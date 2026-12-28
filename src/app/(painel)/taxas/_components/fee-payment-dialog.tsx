"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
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
import { getTodayDateInSaoPaulo } from "@/lib/date";
import { formatCurrency, formatDate } from "@/lib/format";

import { registerFeePaymentAction } from "../_actions/register-fee-payment";
import {
  feePaymentFormSchema,
  formatAmountInput,
  formatDateInput,
  type FeeListItem,
  type FeePaymentFormInput,
} from "../schema";
import { formatFeeCompetence, formatFeeUnit } from "./fee-ui";

type FeePaymentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fee: FeeListItem | null;
};

function shouldRefreshOnError(code: string | undefined) {
  return (
    code === "CONFLICT" ||
    code === "NOT_FOUND" ||
    code === "INVALID_STATUS" ||
    code === "BLOCKED"
  );
}

/** Diálogo de registro de pagamento integral e manual de uma taxa pendente. */
export function FeePaymentDialog(props: FeePaymentDialogProps) {
  if (!props.open) {
    return null;
  }

  return <FeePaymentDialogContent {...props} />;
}

function FeePaymentDialogContent({
  onOpenChange,
  fee,
}: FeePaymentDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const todayInput = formatDateInput(getTodayDateInSaoPaulo(new Date()));

  const form = useForm<FeePaymentFormInput>({
    resolver: zodResolver(feePaymentFormSchema),
    defaultValues: {
      paidAt: todayInput,
      paidAmount: fee ? formatAmountInput(fee.amount) : "",
    },
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handleFormSubmit(values: FeePaymentFormInput) {
    if (!fee) {
      return;
    }

    setServerError(null);

    startTransition(async () => {
      try {
        const result = await registerFeePaymentAction({
          id: fee.id,
          paidAt: values.paidAt,
          paidAmount: values.paidAmount,
          expectedUpdatedAt: fee.updatedAt,
        });

        if (!result.success) {
          setServerError(result.message);

          if (result.errors) {
            for (const [field, messages] of Object.entries(result.errors)) {
              const message = messages[0];

              if (
                message &&
                (field === "paidAt" || field === "paidAmount")
              ) {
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
          "Não foi possível registrar o pagamento. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar pagamento</DialogTitle>
          <DialogDescription>
            Informe a data e o valor do pagamento integral. A baixa é manual e
            não há pagamento parcial.
          </DialogDescription>
        </DialogHeader>

        {fee ? (
          <div className="grid gap-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <p>
              <span className="text-muted-foreground">Unidade:</span>{" "}
              {formatFeeUnit(fee.unitBlock, fee.unitIdentification)}
            </p>
            <p>
              <span className="text-muted-foreground">Competência:</span>{" "}
              {formatFeeCompetence(fee.competence)}
            </p>
            <p>
              <span className="text-muted-foreground">Valor da taxa:</span>{" "}
              <span className="font-medium">{formatCurrency(fee.amount)}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Vencimento:</span>{" "}
              {formatDate(new Date(fee.dueDate))}
            </p>
          </div>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleFormSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="paidAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data do pagamento</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        max={todayInput}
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
                name="paidAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valor pago (R$)</FormLabel>
                    <FormControl>
                      <Input
                        inputMode="decimal"
                        autoComplete="off"
                        disabled={isSubmitting}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {fee
                        ? `Pagamento integral: deve ser igual a ${formatCurrency(fee.amount)}.`
                        : "Pagamento integral igual ao valor da taxa."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
                onClick={() => handleOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting || !fee}>
                {isSubmitting ? (
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2 aria-hidden="true" />
                )}
                Registrar pagamento
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
