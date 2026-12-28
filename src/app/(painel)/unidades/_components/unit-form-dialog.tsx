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
import { Textarea } from "@/components/ui/textarea";

import { createUnitAction } from "../_actions/create-unit";
import { updateUnitAction } from "../_actions/update-unit";
import {
  unitFormSchema,
  type UnitFormInput,
  type UnitListItem,
} from "../schema";

type UnitFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unit: UnitListItem | null;
};

function getDefaultValues(unit: UnitListItem | null): UnitFormInput {
  return {
    identification: unit?.identification ?? "",
    block: unit?.block ?? "",
    floor: unit?.floor === null || unit?.floor === undefined ? "" : String(unit.floor),
    notes: unit?.notes ?? "",
  };
}

/** Diálogo de cadastro/edição de unidade com validação e erros do servidor. */
export function UnitFormDialog(props: UnitFormDialogProps) {
  if (!props.open) {
    return null;
  }

  return <UnitFormDialogContent {...props} />;
}

function UnitFormDialogContent({
  onOpenChange,
  unit,
}: UnitFormDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<UnitFormInput>({
    resolver: zodResolver(unitFormSchema),
    defaultValues: getDefaultValues(unit),
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handleFormSubmit(values: UnitFormInput) {
    setServerError(null);

    startTransition(async () => {
      try {
        const result = unit
          ? await updateUnitAction({
              ...values,
              id: unit.id,
              expectedUpdatedAt: unit.updatedAt,
            })
          : await createUnitAction(values);

        if (!result.success) {
          setServerError(result.message);

          if (result.errors) {
            for (const [field, messages] of Object.entries(result.errors)) {
              if (
                field === "identification" ||
                field === "block" ||
                field === "floor" ||
                field === "notes"
              ) {
                form.setError(field, { message: messages[0] });
              }
            }
          }

          if (result.code === "CONFLICT" || result.code === "NOT_FOUND") {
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
          "Não foi possível salvar a unidade. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {unit ? "Editar unidade" : "Nova unidade"}
          </DialogTitle>
          <DialogDescription>
            {unit
              ? "Atualize os dados da unidade. O status é alterado na lista."
              : "Informe a identificação e, se houver, bloco, andar e observações."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleFormSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="identification"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Identificação</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="Ex.: 101, Apto 12, Casa 3"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="block"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bloco/Torre (opcional)</FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="off"
                        placeholder="Ex.: A, Torre 2"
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
                name="floor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Andar (opcional)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="1"
                        inputMode="numeric"
                        placeholder="Ex.: 10"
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
                  <FormLabel>Observações (opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Informações adicionais sobre a unidade"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Até 500 caracteres. Visível apenas para administradores.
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
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                {unit ? "Salvar alterações" : "Cadastrar unidade"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
