"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";

import { cancelFeeAction } from "../_actions/cancel-fee";
import {
  feeCancelFormSchema,
  type FeeCancelFormInput,
  type FeeListItem,
} from "../schema";
import { formatFeeCompetence, formatFeeUnit } from "./fee-ui";

type FeeCancelDialogProps = {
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

/** Diálogo de cancelamento de taxa pendente com motivo opcional. */
export function FeeCancelDialog(props: FeeCancelDialogProps) {
  if (!props.open) {
    return null;
  }

  return <FeeCancelDialogContent {...props} />;
}

function FeeCancelDialogContent({
  onOpenChange,
  fee,
}: FeeCancelDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<FeeCancelFormInput>({
    resolver: zodResolver(feeCancelFormSchema),
    defaultValues: { cancelReason: "" },
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handleFormSubmit(values: FeeCancelFormInput) {
    if (!fee) {
      return;
    }

    setServerError(null);

    startTransition(async () => {
      try {
        const result = await cancelFeeAction({
          id: fee.id,
          cancelReason: values.cancelReason,
          expectedUpdatedAt: fee.updatedAt,
        });

        if (!result.success) {
          setServerError(result.message);

          if (result.errors?.cancelReason?.[0]) {
            form.setError("cancelReason", {
              message: result.errors.cancelReason[0],
            });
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
          "Não foi possível cancelar a taxa. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cancelar taxa</DialogTitle>
          <DialogDescription>
            Tem certeza que deseja cancelar esta taxa? O cancelamento é
            terminal e não pode ser desfeito. A taxa cancelada deixa de
            bloquear uma nova taxa para a mesma unidade e competência.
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
              <span className="text-muted-foreground">Valor:</span>{" "}
              {formatCurrency(fee.amount)}
            </p>
          </div>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleFormSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="cancelReason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Motivo do cancelamento (opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Ex.: Taxa gerada em duplicidade"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Até 300 caracteres. Fica registrado para controle
                    administrativo.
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
                Voltar
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isSubmitting || !fee}
              >
                {isSubmitting ? (
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Ban aria-hidden="true" />
                )}
                Confirmar cancelamento
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
