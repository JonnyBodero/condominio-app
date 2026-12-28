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

import { createNoticeAction } from "../_actions/create-notice";
import { updateNoticeAction } from "../_actions/update-notice";
import {
  formatDateTimeLocalInput,
  noticeFormSchema,
  type NoticeFormInput,
  type NoticeListItem,
} from "../schema";

type NoticeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notice: NoticeListItem | null;
};

type SubmitIntent = "draft" | "publish" | "update";

function getDefaultValues(notice: NoticeListItem | null): NoticeFormInput {
  return {
    title: notice?.title ?? "",
    content: notice?.content ?? "",
    expiresAt: formatDateTimeLocalInput(notice?.expiresAt ?? null),
  };
}

/** Diálogo de criação/edição de aviso com validação e erros do servidor. */
export function NoticeFormDialog(props: NoticeFormDialogProps) {
  if (!props.open) {
    return null;
  }

  return <NoticeFormDialogContent {...props} />;
}

function NoticeFormDialogContent({
  onOpenChange,
  notice,
}: NoticeFormDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitIntent, setSubmitIntent] = useState<SubmitIntent | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<NoticeFormInput>({
    resolver: zodResolver(noticeFormSchema),
    defaultValues: getDefaultValues(notice),
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function submitForm(values: NoticeFormInput, intent: SubmitIntent) {
    setServerError(null);
    setSubmitIntent(intent);

    startTransition(async () => {
      try {
        const result = notice
          ? await updateNoticeAction({
              ...values,
              id: notice.id,
              expectedUpdatedAt: notice.updatedAt,
            })
          : await createNoticeAction({
              ...values,
              publish: intent === "publish",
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
                field === "title" ||
                field === "content" ||
                field === "expiresAt"
              ) {
                form.setError(field, { message });
              }
            }
          }

          if (result.code === "CONFLICT" || result.code === "NOT_FOUND") {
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
          "Não foi possível salvar o aviso. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      } finally {
        setSubmitIntent(null);
      }
    });
  }

  const handleSaveDraft = form.handleSubmit((values) =>
    submitForm(values, "draft"),
  );
  const handlePublish = form.handleSubmit((values) =>
    submitForm(values, "publish"),
  );
  const handleUpdate = form.handleSubmit((values) =>
    submitForm(values, "update"),
  );

  const isEditing = notice !== null;

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar aviso" : "Novo aviso"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize o aviso. Se ele estiver publicado, a alteração aparece imediatamente para os moradores."
              : "Preencha título, conteúdo e, se desejar, uma validade. Salve como rascunho ou publique na hora."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={isEditing ? handleUpdate : handleSaveDraft}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Título</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="Ex.: Manutenção do elevador"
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
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Conteúdo</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={8}
                      placeholder="Escreva o texto completo do aviso"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    De 10 a 5000 caracteres. Visível para os moradores quando o
                    aviso estiver publicado e vigente.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="expiresAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Validade (opcional)</FormLabel>
                  <FormControl>
                    <Input
                      type="datetime-local"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Horário de Brasília. Deixe em branco para não expirar. Para
                    publicar, a validade deve estar no futuro.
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
              {isEditing ? (
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && submitIntent === "update" ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : null}
                  Salvar alterações
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSaveDraft}
                    disabled={isSubmitting}
                  >
                    {isSubmitting && submitIntent === "draft" ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    Salvar rascunho
                  </Button>
                  <Button
                    type="button"
                    onClick={handlePublish}
                    disabled={isSubmitting}
                  >
                    {isSubmitting && submitIntent === "publish" ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    Publicar
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
