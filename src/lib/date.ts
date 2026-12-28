const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";

function getDatePart(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): string {
  return parts.find((part) => part.type === type)?.value ?? "";
}

/**
 * Retorna a data de hoje no fuso de São Paulo como um `Date` em meia-noite UTC,
 * formato usado pelo Drizzle para comparar colunas `date` (ex.: vencimento de taxas).
 */
export function getTodayDateInSaoPaulo(now: Date): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SAO_PAULO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = getDatePart(parts, "year");
  const month = getDatePart(parts, "month");
  const day = getDatePart(parts, "day");

  return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
}
