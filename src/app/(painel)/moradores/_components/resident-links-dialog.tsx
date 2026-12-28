"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm, type FieldPath } from "react-hook-form";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatUnitLabel } from "@/lib/format";
import { RESIDENT_LINK_TYPE_LABELS } from "@/lib/labels";

import { addResidentLinkAction } from "../_actions/add-resident-link";
import { removeResidentLinkAction } from "../_actions/remove-resident-link";
import {
  residentLinkSchema,
  RESIDENT_LINK_TYPES,
  type ResidentLinkInput,
  type ResidentLinkItem,
  type ResidentListItem,
  type UnitOption,
} from "../schema";

type ResidentLinksDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resident: ResidentListItem | null;
  units: UnitOption[];
};

const DEFAULT_LINK_VALUES: ResidentLinkInput = {
  unitId: "",
  linkType: "PROPRIETARIO",
};

/** Diálogo de gestão de vínculos do morador com unidades ativas. */
export function ResidentLinksDialog(props: ResidentLinksDialogProps) {
  if (!props.open) {
    return null;
  }

  return <ResidentLinksDialogContent {...props} />;
}

function ResidentLinksDialogContent({
  onOpenChange,
  resident,
  units,
}: ResidentLinksDialogProps) {
  const router = useRouter();
  const [addServerError, setAddServerError] = useState<string | null>(null);
  const [isAdding, startAddTransition] = useTransition();
  const [removingLink, setRemovingLink] = useState<ResidentLinkItem | null>(
    null,
  );
  const [isRemoving, startRemoveTransition] = useTransition();

  const activeUnits = units.filter((unit) => unit.status === "ATIVA");

  const form = useForm<ResidentLinkInput>({
    resolver: zodResolver(residentLinkSchema),
    defaultValues: DEFAULT_LINK_VALUES,
  });

  const isSubmitting = form.formState.isSubmitting || isAdding;

  function handleOpenChange(nextOpen: boolean) {
    if ((isSubmitting || isRemoving) && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handleAddSubmit(values: ResidentLinkInput) {
    if (!resident) {
      return;
    }

    setAddServerError(null);

    startAddTransition(async () => {
      try {
        const result = await addResidentLinkAction({
          residentId: resident.id,
          ...values,
        });

        if (!result.success) {
          setAddServerError(result.message);

          if (result.errors) {
            for (const [field, messages] of Object.entries(result.errors)) {
              const message = messages[0];

              if (!message) {
                continue;
              }

              if (field === "unitId" || field === "linkType") {
                form.setError(field as FieldPath<ResidentLinkInput>, {
                  message,
                });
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
        form.reset(DEFAULT_LINK_VALUES);
        router.refresh();
      } catch {
        const message =
          "Não foi possível adicionar o vínculo. Verifique sua conexão e tente novamente.";
        setAddServerError(message);
        toast.error(message);
      }
    });
  }

  function handleConfirmRemove() {
    if (!removingLink) {
      return;
    }

    const linkToRemove = removingLink;

    startRemoveTransition(async () => {
      try {
        const result = await removeResidentLinkAction({ id: linkToRemove.id });

        if (!result.success) {
          toast.error(result.message);

          if (
            result.code === "NOT_FOUND" ||
            result.code === "VALIDATION"
          ) {
            setRemovingLink(null);
          }

          if (result.code === "NOT_FOUND") {
            router.refresh();
          }

          return;
        }

        toast.success(result.message);
        setRemovingLink(null);
        router.refresh();
      } catch {
        toast.error(
          "Não foi possível remover o vínculo. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  return (
    <>
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              Vínculos de {resident?.name ?? "morador"}
            </DialogTitle>
            <DialogDescription>
              Adicione ou remova vínculos com unidades ativas. Remover um
              vínculo não exclui o morador nem as ocorrências já criadas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <section aria-labelledby="current-links-heading" className="space-y-2">
              <h2
                id="current-links-heading"
                className="text-sm font-medium"
              >
                Vínculos atuais
              </h2>
              {!resident || resident.links.length === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                  Nenhum vínculo cadastrado.
                </p>
              ) : (
                <ul className="space-y-2">
                  {resident.links.map((link) => (
                    <li
                      key={link.id}
                      className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium break-words">
                          {formatUnitLabel(
                            link.unitBlock,
                            link.unitIdentification,
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span>
                            {RESIDENT_LINK_TYPE_LABELS[link.linkType]}
                          </span>
                          {link.unitStatus === "INATIVA" ? (
                            <Badge
                              variant="secondary"
                              className="border-transparent bg-muted text-muted-foreground"
                            >
                              Unidade inativa
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="self-start text-destructive hover:bg-destructive/10 hover:text-destructive sm:self-auto"
                        onClick={() => setRemovingLink(link)}
                        disabled={isRemoving}
                      >
                        <Trash2 aria-hidden="true" />
                        Remover
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="add-link-heading"
              className="space-y-3 rounded-lg border p-4"
            >
              <div className="space-y-1">
                <h2 id="add-link-heading" className="text-sm font-medium">
                  Adicionar vínculo
                </h2>
                <p className="text-sm text-muted-foreground">
                  Selecione uma unidade ativa e o tipo de vínculo.
                </p>
              </div>

              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(handleAddSubmit)}
                  className="space-y-3"
                  noValidate
                >
                  <div className="grid gap-3 sm:grid-cols-2">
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
                                  {formatUnitLabel(
                                    unit.block,
                                    unit.identification,
                                  )}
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
                      name="linkType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tipo de vínculo</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={isSubmitting}
                          >
                            <FormControl>
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder="Selecione o tipo" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {RESIDENT_LINK_TYPES.map((linkType) => (
                                <SelectItem key={linkType} value={linkType}>
                                  {RESIDENT_LINK_TYPE_LABELS[linkType]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {activeUnits.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhuma unidade ativa disponível. Cadastre ou reative uma
                      unidade antes de adicionar vínculos.
                    </p>
                  ) : null}

                  {addServerError ? (
                    <div
                      role="alert"
                      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    >
                      {addServerError}
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSubmitting || activeUnits.length === 0}
                  >
                    {isSubmitting ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Plus aria-hidden="true" />
                    )}
                    Adicionar vínculo
                  </Button>
                </form>
              </Form>
            </section>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting || isRemoving}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removingLink !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isRemoving) {
            setRemovingLink(null);
          }
        }}
        title="Remover vínculo"
        description={
          removingLink
            ? `Tem certeza que deseja remover o vínculo de ${RESIDENT_LINK_TYPE_LABELS[removingLink.linkType]} com ${formatUnitLabel(removingLink.unitBlock, removingLink.unitIdentification)}? O morador e as ocorrências já criadas serão preservados.`
            : ""
        }
        confirmLabel="Remover vínculo"
        destructive
        isPending={isRemoving}
        onConfirm={handleConfirmRemove}
      />
    </>
  );
}
