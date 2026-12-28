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
import { OCCURRENCE_CATEGORY_LABELS } from "@/lib/labels";

import { createAdminOccurrenceAction } from "../_actions/create-admin-occurrence";
import { createResidentOccurrenceAction } from "../_actions/create-resident-occurrence";
import {
  OCCURRENCE_CATEGORIES,
  occurrenceAdminCreateSchema,
  occurrenceResidentCreateSchema,
  type OccurrenceAdminCreateInput,
  type OccurrenceResidentCreateInput,
  type OccurrenceUnitOption,
} from "../schema";
import { formatOccurrenceUnit } from "./occurrence-ui";

function unitOptionLabel(unit: OccurrenceUnitOption): string {
  const label = formatOccurrenceUnit(unit.block, unit.identification);

  return unit.status === "ATIVA" ? label : `${label} (inativa)`;
}

const CATEGORY_ITEMS = OCCURRENCE_CATEGORIES.map((category) => ({
  value: category,
  label: OCCURRENCE_CATEGORY_LABELS[category],
}));

type ResidentOccurrenceFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUnits: OccurrenceUnitOption[];
};

/** Diálogo do MORADOR para abrir uma nova ocorrência. */
export function ResidentOccurrenceFormDialog(
  props: ResidentOccurrenceFormDialogProps,
) {
  if (!props.open) {
    return null;
  }

  return <ResidentOccurrenceFormDialogContent {...props} />;
}

function ResidentOccurrenceFormDialogContent({
  onOpenChange,
  activeUnits,
}: ResidentOccurrenceFormDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const getDefaultValues = (): OccurrenceResidentCreateInput => ({
    unitId: activeUnits.length === 1 ? activeUnits[0].id : "",
    category: "" as OccurrenceResidentCreateInput["category"],
    title: "",
    description: "",
  });

  const form = useForm<OccurrenceResidentCreateInput>({
    resolver: zodResolver(occurrenceResidentCreateSchema),
    defaultValues: getDefaultValues(),
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);

    startTransition(async () => {
      try {
        const result = await createResidentOccurrenceAction(values);

        if (!result.success) {
          setServerError(result.message);

          if (result.errors) {
            for (const [field, messages] of Object.entries(result.errors)) {
              const message = messages[0];

              if (!message) {
                continue;
              }

              if (
                field === "unitId" ||
                field === "category" ||
                field === "title" ||
                field === "description"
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

        if (result.data?.id) {
          router.push(`/ocorrencias/${result.data.id}`);
        } else {
          router.refresh();
        }
      } catch {
        const message =
          "Não foi possível abrir a ocorrência. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  });

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nova ocorrência</DialogTitle>
          <DialogDescription>
            Informe a unidade, a categoria e os detalhes do problema. A
            ocorrência será registrada como Aberta com prioridade Média.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="unitId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unidade</FormLabel>
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Selecione a unidade" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {activeUnits.map((unit) => (
                          <SelectItem key={unit.id} value={unit.id}>
                            {unitOptionLabel(unit)}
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
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoria</FormLabel>
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Selecione a categoria" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CATEGORY_ITEMS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Título</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="Ex.: Vazamento na garagem"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    De 3 a 120 caracteres.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrição</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={6}
                      placeholder="Descreva o problema com o máximo de detalhes possível"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    De 10 a 2000 caracteres.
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
                Abrir ocorrência
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

type AdminOccurrenceFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  units: OccurrenceUnitOption[];
};

const NO_UNIT_VALUE = "__none__";

/** Diálogo do ADMIN para registrar uma ocorrência em nome do condomínio. */
export function AdminOccurrenceFormDialog(
  props: AdminOccurrenceFormDialogProps,
) {
  if (!props.open) {
    return null;
  }

  return <AdminOccurrenceFormDialogContent {...props} />;
}

function AdminOccurrenceFormDialogContent({
  onOpenChange,
  units,
}: AdminOccurrenceFormDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const getDefaultValues = (): OccurrenceAdminCreateInput => ({
    unitId: "",
    category: "" as OccurrenceAdminCreateInput["category"],
    priority: "MEDIA",
    title: "",
    description: "",
  });

  const form = useForm<OccurrenceAdminCreateInput>({
    resolver: zodResolver(occurrenceAdminCreateSchema),
    defaultValues: getDefaultValues(),
  });

  const isSubmitting = form.formState.isSubmitting || isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);

    startTransition(async () => {
      try {
        const result = await createAdminOccurrenceAction({
          ...values,
          unitId: values.unitId === NO_UNIT_VALUE ? "" : values.unitId,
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
                field === "unitId" ||
                field === "category" ||
                field === "priority" ||
                field === "title" ||
                field === "description"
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

        if (result.data?.id) {
          router.push(`/ocorrencias/${result.data.id}`);
        } else {
          router.refresh();
        }
      } catch {
        const message =
          "Não foi possível registrar a ocorrência. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  });

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nova ocorrência administrativa</DialogTitle>
          <DialogDescription>
            Registre uma ocorrência em nome do condomínio. A unidade é
            opcional e a prioridade inicial pode ser definida agora.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="unitId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unidade (opcional)</FormLabel>
                    <Select
                      value={field.value === "" ? NO_UNIT_VALUE : field.value}
                      onValueChange={(value) =>
                        field.onChange(value === NO_UNIT_VALUE ? "" : value)
                      }
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NO_UNIT_VALUE}>Sem unidade</SelectItem>
                        {units.map((unit) => (
                          <SelectItem key={unit.id} value={unit.id}>
                            {unitOptionLabel(unit)}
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
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoria</FormLabel>
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Selecione a categoria" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CATEGORY_ITEMS.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prioridade</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isSubmitting}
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

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Título</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="Ex.: Portão da garagem desalinhado"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    De 3 a 120 caracteres.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrição</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={6}
                      placeholder="Descreva a ocorrência"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    De 10 a 2000 caracteres.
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
                Registrar ocorrência
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
