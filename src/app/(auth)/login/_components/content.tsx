"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { signInAction } from "../_actions/sign-in";
import { signInSchema, type SignInInput } from "../schema";

type LoginContentProps = {
  motivo: string | null;
  next?: string;
};

function getNoticeMessage(reason: string | null): string | null {
  if (reason === "sessao") {
    return "Sua sessão expirou. Entre novamente para continuar.";
  }

  if (reason === "acesso-negado") {
    return "Sua sessão foi encerrada ou seu acesso não está autorizado. Entre novamente ou procure o administrador do condomínio.";
  }

  return null;
}

export function LoginContent({ motivo, next }: LoginContentProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const notice = getNoticeMessage(motivo);

  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function handleFormSubmit(values: SignInInput) {
    setServerError(null);

    startTransition(async () => {
      try {
        const result = await signInAction({
          ...values,
          next,
        });

        if (result.success) {
          router.replace(result.redirectTo);
          router.refresh();
          return;
        }

        setServerError(result.message);

        if (result.errors?.email?.[0]) {
          form.setError("email", { message: result.errors.email[0] });
        }

        if (result.errors?.password?.[0]) {
          form.setError("password", { message: result.errors.password[0] });
        }
      } catch {
        setServerError(
          "Não foi possível entrar. Verifique sua conexão e tente novamente.",
        );
      }
    });
  }

  const isSubmitting = form.formState.isSubmitting || isPending;

  return (
    <Card className="relative w-full max-w-md">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <CardHeader className="text-center">
        <div
          className="mx-auto mb-2 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground"
          aria-hidden="true"
        >
          <Building2 className="size-5" />
        </div>
        <CardTitle className="text-xl">Entrar</CardTitle>
        <CardDescription>
          Acesse o painel do condomínio com suas credenciais.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {notice ? (
          <div
            role="status"
            className="rounded-md border border-amber-500/30 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200"
          >
            {notice}
          </div>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleFormSubmit)}
            className="space-y-5"
            noValidate
          >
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
                      placeholder="voce@condominio.com.br"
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
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Senha</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="current-password"
                      placeholder="Sua senha"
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

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Entrando...
                </>
              ) : (
                "Entrar"
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
