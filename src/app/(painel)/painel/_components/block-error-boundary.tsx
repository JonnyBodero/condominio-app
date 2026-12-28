"use client";

import { catchError, type ErrorInfo } from "next/error";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type BlockErrorFallbackProps = {
  title: string;
  message?: string;
};

function BlockErrorFallback(
  { title, message }: BlockErrorFallbackProps,
  { retry }: ErrorInfo,
) {
  return (
    <Card role="alert" className="gap-4 border-destructive/30 py-5">
      <CardHeader className="gap-1 px-5">
        <CardTitle className="flex items-center gap-2 text-base">
          <TriangleAlert
            className="size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-5">
        <p className="text-sm text-muted-foreground">
          {message ?? "Não foi possível carregar este bloco."} Tente novamente
          em instantes.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => retry()}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Tentar novamente
        </Button>
      </CardContent>
    </Card>
  );
}

/**
 * Limite de erro por bloco do painel. Usa `catchError` para que uma falha
 * exiba erro local com "Tentar novamente" sem derrubar os demais blocos.
 */
export const BlockErrorBoundary = catchError(BlockErrorFallback);
