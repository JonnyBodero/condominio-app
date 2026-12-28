const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const numberFormatter = new Intl.NumberFormat("pt-BR");

const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

/** Formata um valor numérico em reais (R$), no padrão pt-BR. */
export function formatCurrency(value: number): string {
  return currencyFormatter.format(Number.isFinite(value) ? value : 0);
}

/** Formata um número inteiro/decimal no padrão pt-BR (ex.: separador de milhar). */
export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

/** Formata data e hora no padrão pt-BR, no fuso de São Paulo. */
export function formatDateTime(date: Date): string {
  return dateTimeFormatter.format(date);
}

/**
 * Formata uma data sem horário (armazenada em meia-noite UTC, como colunas
 * `date`) no padrão pt-BR, sem sofrer deslocamento de fuso.
 */
export function formatDate(date: Date): string {
  return dateFormatter.format(date);
}

/** Monta um rótulo legível de unidade a partir de bloco (opcional) e identificação. */
export function formatUnitLabel(
  block: string | null | undefined,
  identification: string,
): string {
  const trimmedBlock = block?.trim();
  const trimmedIdentification = identification.trim();

  return trimmedBlock
    ? `Bloco ${trimmedBlock} · ${trimmedIdentification}`
    : trimmedIdentification;
}
