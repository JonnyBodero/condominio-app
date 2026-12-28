"use client";

import { useEffect, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Loader2, MessageSquarePlus, Save } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OCCURRENCE_STATUS_LABELS } from "@/lib/labels";

import { addOccurrenceCommentAction } from "../_actions/add-occurrence-comment";
import { cancelOccurrenceAction } from "../_actions/cancel-occurrence";
import { changeOccurrenceStatusAction } from "../_actions/change-occurrence-status";
import { updateOccurrencePriorityAction } from "../_actions/update-occurrence-priority";
import {
  getAllowedOccurrenceTransitions,
  occurrenceCancelFormSchema,
  occurrenceCommentFormSchema,
  occurrencePriorityFormSchema,
  occurrenceStatusChangeFormSchema,
  type OccurrenceActionErrorCode,
  type OccurrenceCancelFormInput,
  type OccurrenceCommentFormInput,
  type OccurrenceDetailItem,
  type OccurrencePriorityFormInput,
  type OccurrenceStatusChangeFormInput,
} from "../schema";

function shouldRefreshOnError(code: OccurrenceActionErrorCode | undefined) {
  return (
    code === "CONFLICT" ||
    code === "NOT_FOUND" ||
    code === "INVALID_STATUS" ||
    code === "INVALID_TRANSITION" ||
    code === "BLOCKED"
  );
}

type OccurrenceControlProps = {
  occurrence: OccurrenceDetailItem;
};

/** Controle administrativo de prioridade (bloqueado quando cancelada). */
export function OccurrencePriorityControl({
  occurrence,
}: OccurrenceControlProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<OccurrencePriorityFormInput>({
    resolver: zodResolver(occurrencePriorityFormSchema),
    defaultValues: { priority: occurrence.priority },
  });

  useEffect(() => {
    form.reset({ priority: occurrence.priority });
  }, [occurrence.priority, occurrence.updatedAt, form]);

  const isSubmitting = form.formState.isSubmitting || isPending;
  const isCanceled = occurrence.status === "CANCELADA";

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      try {
        const result = await updateOccurrencePriorityAction({
          id: occurrence.id,
          priority: values.priority,
          expectedUpdatedAt: occurrence.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (result.code === "CONFLICT" || result.code === "NOT_FOUND") {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível atualizar a prioridade. Verifique sua conexão e tente novamente.",
        );
      }
    });
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        <FormField
          control={form.control}
          name="priority"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Prioridade</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={isSubmitting || isCanceled}
              >
                <FormControl>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="BAIXA">Baixa</SelectItem>
                  <SelectItem value="MEDIA">Média</SelectItem>
                  <SelectItem value="ALTA">Alta</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" variant="outline" disabled={isSubmitting || isCanceled}>
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          Salvar prioridade
        </Button>
      </form>
    </Form>
  );
}

/** Controle administrativo de transição de status com observação opcional. */
export function OccurrenceStatusControl({
  occurrence,
}: OccurrenceControlProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const transitions = getAllowedOccurrenceTransitions(occurrence.status);

  const form = useForm<OccurrenceStatusChangeFormInput>({
    resolver: zodResolver(occurrenceStatusChangeFormSchema),
    defaultValues: {
      toStatus: transitions[0] ?? occurrence.status,
      note: "",
    },
  });

  useEffect(() => {
    if (transitions.length > 0) {
      form.reset({ toStatus: transitions[0], note: "" });
    }
  }, [occurrence.status, occurrence.updatedAt, transitions, form]);

  if (transitions.length === 0) {
    return null;
  }

  const isSubmitting = form.formState.isSubmitting || isPending;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      try {
        const result = await changeOccurrenceStatusAction({
          id: occurrence.id,
          toStatus: values.toStatus,
          note: values.note,
          expectedUpdatedAt: occurrence.updatedAt,
        });

        if (!result.success) {
          toast.error(result.message);

          if (shouldRefreshOnError(result.code)) {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        form.reset({ toStatus: values.toStatus, note: "" });
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível alterar o status. Verifique sua conexão e tente novamente.",
        );
      }
    });
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        <FormField
          control={form.control}
          name="toStatus"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Novo status</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={isSubmitting}
              >
                <FormControl>
                  <SelectTrigger className="w-full sm:w-56">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {transitions.map((status) => (
                    <SelectItem key={status} value={status}>
                      {OCCURRENCE_STATUS_LABELS[status]}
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
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Observação (opcional)</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Ex.: Equipe de manutenção acionada"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Até 500 caracteres. Fica registrada no histórico da ocorrência.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Alterar status
        </Button>
      </form>
    </Form>
  );
}

/** Cancelamento pelo MORADOR, permitido apenas quando a ocorrência está Aberta. */
export function ResidentCancelOccurrenceControl({
  occurrence,
}: OccurrenceControlProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<OccurrenceCancelFormInput>({
    resolver: zodResolver(occurrenceCancelFormSchema),
    defaultValues: { note: "" },
  });

  useEffect(() => {
    if (open) {
      form.reset({ note: "" });
    }
  }, [open, form]);

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    setOpen(nextOpen);
  }

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      try {
        const result = await cancelOccurrenceAction({
          id: occurrence.id,
          note: values.note,
        });

        if (!result.success) {
          toast.error(result.message);

          if (result.code === "NOT_FOUND" || result.code === "INVALID_STATUS") {
            setOpen(false);
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setOpen(false);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível cancelar a ocorrência. Verifique sua conexão e tente novamente.",
        );
      }
    });
  });

  if (occurrence.status !== "ABERTA") {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setOpen(true)}
      >
        <Ban aria-hidden="true" />
        Cancelar ocorrência
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Cancelar ocorrência</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja cancelar esta ocorrência? Após o
              cancelamento ela fica somente leitura e não pode ser reaberta
              pelo morador.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Justificativa (opcional)</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={3}
                        placeholder="Ex.: Problema resolvido por conta própria"
                        disabled={isSubmitting}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Até 500 caracteres. Fica registrada no histórico.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : null}
                  Confirmar cancelamento
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Formulário de novo comentário, disponível enquanto não cancelada. */
export function OccurrenceCommentForm({
  occurrence,
}: OccurrenceControlProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<OccurrenceCommentFormInput>({
    resolver: zodResolver(occurrenceCommentFormSchema),
    defaultValues: { content: "" },
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      try {
        const result = await addOccurrenceCommentAction({
          occurrenceId: occurrence.id,
          content: values.content,
        });

        if (!result.success) {
          const contentError = result.errors?.content?.[0];

          if (contentError) {
            form.setError("content", { message: contentError });
          }

          toast.error(result.message);

          if (result.code === "BLOCKED" || result.code === "NOT_FOUND") {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        form.reset({ content: "" });
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível adicionar o comentário. Verifique sua conexão e tente novamente.",
        );
      }
    });
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Adicionar comentário</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Escreva um comentário sobre o andamento..."
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormDescription>De 1 a 1000 caracteres.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <MessageSquarePlus aria-hidden="true" />
          )}
          Comentar
        </Button>
      </form>
    </Form>
  );
}
