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

import { updateResidentAction } from "../_actions/update-resident";
import {
  residentEditFormSchema,
  type ResidentEditFormInput,
  type ResidentListItem,
} from "../schema";

type ResidentEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resident: ResidentListItem | null;
};

function getDefaultValues(
  resident: ResidentListItem | null,
): ResidentEditFormInput {
  return {
    name: resident?.name ?? "",
    email: resident?.email ?? "",
    phone: resident?.phone ?? "",
  };
}

/** Diálogo de edição dos dados do morador, incluindo o e-mail de login. */
export function ResidentEditDialog(props: ResidentEditDialogProps) {
  if (!props.open) {
    return null;
  }

  return <ResidentEditDialogContent {...props} />;
}

function ResidentEditDialogContent({
  onOpenChange,
  resident,
}: ResidentEditDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ResidentEditFormInput>({
    resolver: zodResolver(residentEditFormSchema),
    defaultValues: getDefaultValues(resident),
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handleFormSubmit(values: ResidentEditFormInput) {
    if (!resident) {
      return;
    }

    setServerError(null);

    startTransition(async () => {
      try {
        const result = await updateResidentAction({
          ...values,
          id: resident.id,
          expectedUpdatedAt: resident.updatedAt,
        });

        if (!result.success) {
          setServerError(result.message);

          if (result.errors) {
            for (const [field, messages] of Object.entries(result.errors)) {
              const message = messages[0];

              if (!message) {
                continue;
              }

              if (
                field === "name" ||
                field === "email" ||
                field === "phone"
              ) {
                form.setError(field, { message });
              }
            }
          }

          toast.error(result.message);
          return;
        }

        toast.success(result.message);
        onOpenChange(false);
        router.refresh();
      } catch {
        const message =
          "Não foi possível atualizar o morador. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar morador</DialogTitle>
          <DialogDescription>
            Atualize nome, e-mail de login e telefone. A alteração de e-mail é
            sincronizada com o Supabase Auth.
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
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome completo</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="name"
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
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Alterar o e-mail atualiza também a identidade de login no
                    Supabase Auth.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Telefone (opcional)</FormLabel>
                  <FormControl>
                    <Input
                      type="tel"
                      autoComplete="tel"
                      placeholder="(11) 91234-5678"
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
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Salvar alterações
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
