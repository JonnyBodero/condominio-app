"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type FieldPath } from "react-hook-form";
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
import { formatUnitLabel } from "@/lib/format";
import { RESIDENT_LINK_TYPE_LABELS } from "@/lib/labels";

import { createResidentAction } from "../_actions/create-resident";
import {
  RESIDENT_LINK_TYPES,
  residentCreateFormSchema,
  type ResidentCreateFormInput,
  type ResidentCreateMode,
  type UnitOption,
} from "../schema";

type ResidentCreateDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  units: UnitOption[];
};

const DEFAULT_VALUES: ResidentCreateFormInput = {
  name: "",
  email: "",
  phone: "",
  mode: "INVITE",
  password: "",
  links: [],
};

/** Diálogo de cadastro de morador com convite e vínculos iniciais opcionais. */
export function ResidentCreateDialog(props: ResidentCreateDialogProps) {
  if (!props.open) {
    return null;
  }

  return <ResidentCreateDialogContent {...props} />;
}

function ResidentCreateDialogContent({
  onOpenChange,
  units,
}: ResidentCreateDialogProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [createMode, setCreateMode] = useState<ResidentCreateMode>("INVITE");
  const [isPending, startTransition] = useTransition();

  const activeUnits = units.filter((unit) => unit.status === "ATIVA");

  const form = useForm<ResidentCreateFormInput>({
    resolver: zodResolver(residentCreateFormSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "links",
  });

  const isSubmitting = form.formState.isSubmitting || isPending;
  const linksError = form.formState.errors.links;
  const linksErrorMessage =
    typeof linksError?.message === "string" ? linksError.message : null;

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting && !nextOpen) {
      return;
    }

    onOpenChange(nextOpen);
  }

  function handleFormSubmit(values: ResidentCreateFormInput) {
    setServerError(null);

    startTransition(async () => {
      try {
        const result = await createResidentAction(values);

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
                field === "phone" ||
                field === "mode" ||
                field === "password" ||
                field === "links" ||
                /^links\.\d+\.(unitId|linkType)$/.test(field)
              ) {
                form.setError(field as FieldPath<ResidentCreateFormInput>, {
                  message,
                });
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
          "Não foi possível cadastrar o morador. Verifique sua conexão e tente novamente.";
        setServerError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Novo morador</DialogTitle>
          <DialogDescription>
            {createMode === "PASSWORD"
              ? "Cadastre o morador com uma senha inicial. O acesso já será criado como Ativo, sem envio de e-mail."
              : "Cadastre o morador e envie o convite de acesso. Ele ficará com o status Convite pendente até concluir o primeiro acesso."}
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
                      placeholder="Ex.: Maria da Silva"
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
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-mail</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder="morador@email.com"
                        disabled={isSubmitting}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {createMode === "PASSWORD"
                        ? "Será usado como identidade de login e poderá ser alterado na edição do morador."
                        : "Será usado como identidade de login. Use um e-mail real que possa receber o convite."}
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="mode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Forma de criação</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        setCreateMode(value as ResidentCreateMode);
                      }}
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="INVITE">
                          Enviar convite por e-mail
                        </SelectItem>
                        <SelectItem value="PASSWORD">
                          Criar ativo com senha
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {createMode === "PASSWORD"
                        ? "Cria o acesso já ativo, sem disparar e-mail."
                        : "Envia o convite pelo Supabase Auth e mantém o status Convite pendente."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {createMode === "PASSWORD" ? (
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Senha inicial</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          placeholder="Mínimo de 8 caracteres"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        O morador usará esta senha no primeiro acesso.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
            </div>

            <div className="space-y-3 rounded-lg border p-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  Vínculos com unidades (opcional)
                </p>
                <p className="text-sm text-muted-foreground">
                  É possível adicionar ou remover vínculos depois. Só são
                  permitidas unidades ativas.
                </p>
              </div>

              {fields.length > 0 ? (
                <ul className="space-y-3">
                  {fields.map((item, index) => (
                    <li
                      key={item.id}
                      className="rounded-lg border bg-muted/20 p-3"
                    >
                      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
                        <FormField
                          control={form.control}
                          name={`links.${index}.unitId`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Unidade</FormLabel>
                              <Select
                                value={field.value}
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
                          name={`links.${index}.linkType`}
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
                                    <SelectItem
                                      key={linkType}
                                      value={linkType}
                                    >
                                      {RESIDENT_LINK_TYPE_LABELS[linkType]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mt-6"
                          onClick={() => remove(index)}
                          disabled={isSubmitting}
                          aria-label={`Remover vínculo ${index + 1}`}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}

              {linksErrorMessage ? (
                <p className="text-sm text-destructive" role="alert">
                  {linksErrorMessage}
                </p>
              ) : null}

              <div className="space-y-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    append({
                      unitId: "",
                      linkType: "PROPRIETARIO",
                    })
                  }
                  disabled={isSubmitting || activeUnits.length === 0}
                >
                  <Plus aria-hidden="true" />
                  Adicionar vínculo
                </Button>
                {activeUnits.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma unidade ativa disponível. Cadastre ou reative uma
                    unidade antes de vincular.
                  </p>
                ) : null}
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
                onClick={() => handleOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                {createMode === "PASSWORD"
                  ? "Cadastrar com acesso ativo"
                  : "Cadastrar e enviar convite"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
