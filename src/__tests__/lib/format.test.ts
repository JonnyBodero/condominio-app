import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatUnitLabel,
} from "@/lib/format";

function normalizeSpaces(value: string): string {
  return value.replace(/\u00a0/g, " ");
}

describe("format", () => {
  it("formata valores em reais no padrão pt-BR", () => {
    expect(normalizeSpaces(formatCurrency(1234.5))).toBe("R$ 1.234,50");
    expect(normalizeSpaces(formatCurrency(0))).toBe("R$ 0,00");
  });

  it("usa zero como fallback para valores não finitos", () => {
    expect(normalizeSpaces(formatCurrency(Number.NaN))).toBe("R$ 0,00");
    expect(normalizeSpaces(formatCurrency(Number.POSITIVE_INFINITY))).toBe(
      "R$ 0,00",
    );
    expect(formatNumber(Number.NaN)).toBe("0");
    expect(formatNumber(Number.NEGATIVE_INFINITY)).toBe("0");
  });

  it("formata números inteiros no padrão pt-BR", () => {
    expect(formatNumber(1234567)).toBe("1.234.567");
    expect(formatNumber(42)).toBe("42");
  });

  it("formata data e hora no fuso de São Paulo", () => {
    expect(normalizeSpaces(formatDateTime(new Date("2026-12-28T13:30:00.000Z")))).toBe(
      "28/12/2026, 10:30",
    );
    expect(normalizeSpaces(formatDateTime(new Date("2026-12-28T02:30:00.000Z")))).toBe(
      "27/12/2026, 23:30",
    );
  });

  it("formata datas sem sofrer deslocamento de fuso", () => {
    expect(formatDate(new Date("2026-12-28T00:00:00.000Z"))).toBe(
      "28/12/2026",
    );
    expect(formatDate(new Date("2024-02-29T00:00:00.000Z"))).toBe(
      "29/02/2024",
    );
  });

  it("monta o rótulo de unidade com e sem bloco", () => {
    expect(formatUnitLabel("A", "101")).toBe("Bloco A · 101");
    expect(formatUnitLabel(" B ", " 202 ")).toBe("Bloco B · 202");
    expect(formatUnitLabel(null, "101")).toBe("101");
    expect(formatUnitLabel(undefined, "101")).toBe("101");
    expect(formatUnitLabel("   ", "101")).toBe("101");
  });
});
