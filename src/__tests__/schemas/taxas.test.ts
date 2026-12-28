import {
  FEE_MAX_AMOUNT_CENTS,
  FEE_SITUATIONS,
  compareFeeUnitLabels,
  feeBatchFormSchema,
  feeCancelSchema,
  feeFormSchema,
  feePaymentSchema,
  feeStatusActionSchema,
  feeUpdateSchema,
  formatAmountInput,
  formatCentsToDecimal,
  formatCompetenceLabel,
  formatDateInput,
  getFeeSituation,
  isUuid,
  parseAdminFeeFilters,
  parseCompetence,
  parseCurrencyToCents,
  parseDateOnly,
  parseResidentFeeFilters,
} from "@/app/(painel)/taxas/schema";

const UUID = "3f2b0c9e-6c1d-4a4e-9a2b-1c2d3e4f5a6b";
const OTHER_UUID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function expectInvalid(
  result: { success: boolean; error?: { issues: unknown[] } },
): void {
  expect(result.success).toBe(false);
}

describe("utils de taxas", () => {
  it("valida UUID", () => {
    expect(isUuid(UUID)).toBe(true);
    expect(isUuid("nao-e-uuid")).toBe(false);
    expect(isUuid("")).toBe(false);
  });

  it("parseDateOnly aceita datas reais e rejeita inválidas", () => {
    expect(parseDateOnly("2026-01-15")?.toISOString()).toBe(
      "2026-01-15T00:00:00.000Z",
    );
    expect(parseDateOnly(" 2024-02-29 ")?.toISOString()).toBe(
      "2024-02-29T00:00:00.000Z",
    );
    expect(parseDateOnly("2025-02-29")).toBeNull();
    expect(parseDateOnly("2026-13-01")).toBeNull();
    expect(parseDateOnly("2026-00-10")).toBeNull();
    expect(parseDateOnly("2026-04-31")).toBeNull();
    expect(parseDateOnly("2026-1-5")).toBeNull();
    expect(parseDateOnly("")).toBeNull();
  });

  it("formatDateInput gera o valor de input date", () => {
    expect(formatDateInput(new Date("2026-03-05T00:00:00.000Z"))).toBe(
      "2026-03-05",
    );
    expect(formatDateInput(new Date("2026-12-31T00:00:00.000Z"))).toBe(
      "2026-12-31",
    );
    expect(formatDateInput(new Date("data-invalida"))).toBe("");
  });

  it("parseCompetence valida formato e intervalo de anos", () => {
    expect(parseCompetence("2026-03")).toEqual({ year: 2026, month: 3 });
    expect(parseCompetence(" 2000-01 ")).toEqual({ year: 2000, month: 1 });
    expect(parseCompetence("2100-12")).toEqual({ year: 2100, month: 12 });
    expect(parseCompetence("1999-12")).toBeNull();
    expect(parseCompetence("2101-01")).toBeNull();
    expect(parseCompetence("2026-00")).toBeNull();
    expect(parseCompetence("2026-13")).toBeNull();
    expect(parseCompetence("2026-3")).toBeNull();
    expect(parseCompetence("2026-03-01")).toBeNull();
    expect(parseCompetence("")).toBeNull();
  });

  it("formatCompetenceLabel exibe MM/AAAA e preserva valores inválidos", () => {
    expect(formatCompetenceLabel("2026-03")).toBe("03/2026");
    expect(formatCompetenceLabel("2026-12")).toBe("12/2026");
    expect(formatCompetenceLabel("2026-3")).toBe("2026-3");
  });
});

describe("parseCurrencyToCents", () => {
  it.each([
    ["1.234,56", 123456],
    ["350,00", 35000],
    ["350.00", 35000],
    ["350", 35000],
    ["R$ 1.234,56", 123456],
    ["r$350,5", 35050],
    ["1.234", 123400],
    ["0,01", 1],
    ["1234,56", 123456],
    ["12.34", 1234],
  ])("converte %s em %s centavos", (raw, expected) => {
    expect(parseCurrencyToCents(raw)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    "abc",
    "-10",
    "1,2,3",
    "1.234,567",
    "1,234",
    "1.23.45",
    "1.234.56",
    "R$",
    "10,",
    ".50",
    "90071992547410,00",
  ])("retorna null para %s", (raw) => {
    expect(parseCurrencyToCents(raw)).toBeNull();
  });

  it("converte centavos para decimal e para o input em pt-BR", () => {
    expect(formatCentsToDecimal(123456)).toBe("1234.56");
    expect(formatCentsToDecimal(50)).toBe("0.50");
    expect(formatCentsToDecimal(0)).toBe("0.00");
    expect(formatAmountInput(1234.5)).toBe("1234,50");
    expect(formatAmountInput(0)).toBe("0,00");
    expect(formatAmountInput(Number.NaN)).toBe("");
    expect(formatAmountInput(Number.POSITIVE_INFINITY)).toBe("");
  });
});

describe("regras de situação e ordenação de taxas", () => {
  const today = new Date("2026-06-10T00:00:00.000Z");

  it("considera vencida apenas taxa pendente com vencimento anterior a hoje", () => {
    expect(
      getFeeSituation("PENDENTE", new Date("2026-06-09T00:00:00.000Z"), today),
    ).toBe("VENCIDA");
    expect(
      getFeeSituation("PENDENTE", new Date("2026-06-10T00:00:00.000Z"), today),
    ).toBe("PENDENTE");
    expect(
      getFeeSituation("PENDENTE", new Date("2026-06-11T00:00:00.000Z"), today),
    ).toBe("PENDENTE");
    expect(
      getFeeSituation("PAGA", new Date("2026-06-01T00:00:00.000Z"), today),
    ).toBe("PAGA");
    expect(
      getFeeSituation("CANCELADA", new Date("2026-06-01T00:00:00.000Z"), today),
    ).toBe("CANCELADA");
  });

  it("expõe as situações de taxa", () => {
    expect(FEE_SITUATIONS).toEqual([
      "PENDENTE",
      "VENCIDA",
      "PAGA",
      "CANCELADA",
    ]);
  });

  it("ordena unidades por bloco (nulos primeiro) e identificação numérica", () => {
    expect(
      compareFeeUnitLabels(
        { block: null, identification: "101" },
        { block: "A", identification: "101" },
      ),
    ).toBeLessThan(0);

    expect(
      compareFeeUnitLabels(
        { block: "A", identification: "2" },
        { block: "A", identification: "10" },
      ),
    ).toBeLessThan(0);

    expect(
      compareFeeUnitLabels(
        { block: "B", identification: "101" },
        { block: "A", identification: "101" },
      ),
    ).toBeGreaterThan(0);

    expect(
      compareFeeUnitLabels(
        { block: "A", identification: "101" },
        { block: "A", identification: "101" },
      ),
    ).toBe(0);
  });
});

describe("schemas de taxas", () => {
  const validForm = {
    unitId: UUID,
    competence: "2026-03",
    amount: " 350,00 ",
    dueDate: "2026-03-10",
    notes: "  Taxa de condomínio  ",
  };

  it("aceita formulário válido e aplica trim", () => {
    expect(feeFormSchema.parse(validForm)).toEqual({
      unitId: UUID,
      competence: "2026-03",
      amount: "350,00",
      dueDate: "2026-03-10",
      notes: "Taxa de condomínio",
    });
  });

  it("aceita o valor máximo permitido", () => {
    const result = feeFormSchema.safeParse({
      ...validForm,
      amount: "1.000.000,00",
    });

    expect(result.success).toBe(true);
    expect(FEE_MAX_AMOUNT_CENTS).toBe(100_000_000);
  });

  it("rejeita unidade, competência e vencimento inválidos", () => {
    const invalidUnit = feeFormSchema.safeParse({
      ...validForm,
      unitId: "invalida",
    });
    expectInvalid(invalidUnit);
    if (!invalidUnit.success) {
      expect(invalidUnit.error.issues[0]?.message).toBe("Selecione a unidade.");
    }

    const invalidCompetence = feeFormSchema.safeParse({
      ...validForm,
      competence: "2026-13",
    });
    expectInvalid(invalidCompetence);
    if (!invalidCompetence.success) {
      expect(invalidCompetence.error.issues[0]?.message).toBe(
        "Informe uma competência válida (mês/ano).",
      );
    }

    const invalidDueDate = feeFormSchema.safeParse({
      ...validForm,
      dueDate: "2026-02-30",
    });
    expectInvalid(invalidDueDate);
    if (!invalidDueDate.success) {
      expect(invalidDueDate.error.issues[0]?.message).toBe(
        "Informe um vencimento válido.",
      );
    }
  });

  it("rejeita valor vazio, zero, inválido ou acima do máximo", () => {
    const empty = feeFormSchema.safeParse({ ...validForm, amount: "" });
    expectInvalid(empty);
    if (!empty.success) {
      expect(empty.error.issues[0]?.message).toBe("Informe o valor.");
    }

    const zero = feeFormSchema.safeParse({ ...validForm, amount: "0" });
    expectInvalid(zero);
    if (!zero.success) {
      expect(zero.error.issues[0]?.message).toBe(
        "O valor deve ser maior que zero.",
      );
    }

    const invalid = feeFormSchema.safeParse({ ...validForm, amount: "-10" });
    expectInvalid(invalid);
    if (!invalid.success) {
      expect(invalid.error.issues[0]?.message).toBe(
        "Informe um valor válido em reais (ex.: 350,00).",
      );
    }

    const aboveMax = feeFormSchema.safeParse({
      ...validForm,
      amount: "1000000,01",
    });
    expectInvalid(aboveMax);
    if (!aboveMax.success) {
      expect(aboveMax.error.issues[0]?.message).toBe(
        "O valor máximo permitido é R$ 1.000.000,00.",
      );
    }
  });

  it("limita o tamanho da observação", () => {
    const result = feeFormSchema.safeParse({
      ...validForm,
      notes: "a".repeat(501),
    });

    expectInvalid(result);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "A observação deve ter no máximo 500 caracteres.",
      );
    }
  });

  it("valida atualização de taxa e dados de concorrência", () => {
    const valid = {
      id: UUID,
      amount: "350,00",
      dueDate: "2026-03-10",
      notes: "",
      expectedUpdatedAt: "2026-03-10T12:00:00.000Z",
    };

    expect(feeUpdateSchema.safeParse(valid).success).toBe(true);

    const invalidId = feeUpdateSchema.safeParse({ ...valid, id: "x" });
    expectInvalid(invalidId);
    if (!invalidId.success) {
      expect(invalidId.error.issues[0]?.message).toBe("Taxa inválida.");
    }

    for (const expectedUpdatedAt of ["", "nao-e-data"]) {
      const result = feeUpdateSchema.safeParse({
        ...valid,
        expectedUpdatedAt,
      });
      expectInvalid(result);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(
          "Dados desatualizados. Recarregue a página.",
        );
      }
    }
  });

  it("valida lote, pagamento, ações de status e cancelamento", () => {
    expect(
      feeBatchFormSchema.safeParse({
        competence: "2026-03",
        amount: "350,00",
        dueDate: "2026-03-10",
      }).success,
    ).toBe(true);

    expect(
      feeBatchFormSchema.safeParse({
        competence: "2026-13",
        amount: "350,00",
        dueDate: "2026-03-10",
      }).success,
    ).toBe(false);

    const payment = {
      id: UUID,
      paidAt: "2026-03-09",
      paidAmount: "350,00",
      expectedUpdatedAt: "2026-03-10T12:00:00.000Z",
    };
    expect(feePaymentSchema.safeParse(payment).success).toBe(true);

    const invalidPaidAt = feePaymentSchema.safeParse({
      ...payment,
      paidAt: "2026-02-30",
    });
    expectInvalid(invalidPaidAt);
    if (!invalidPaidAt.success) {
      expect(invalidPaidAt.error.issues[0]?.message).toBe(
        "Informe uma data de pagamento válida.",
      );
    }

    expect(
      feeStatusActionSchema.safeParse({
        id: UUID,
        expectedUpdatedAt: payment.expectedUpdatedAt,
      }).success,
    ).toBe(true);
    expect(feeStatusActionSchema.safeParse({ id: "x" }).success).toBe(false);

    const cancel = feeCancelSchema.safeParse({
      id: OTHER_UUID,
      cancelReason: "  Cobrança indevida  ",
      expectedUpdatedAt: payment.expectedUpdatedAt,
    });
    expect(cancel.success).toBe(true);
    if (cancel.success) {
      expect(cancel.data.cancelReason).toBe("Cobrança indevida");
    }

    expect(
      feeCancelSchema.safeParse({
        id: UUID,
        cancelReason: "",
        expectedUpdatedAt: payment.expectedUpdatedAt,
      }).success,
    ).toBe(true);

    const longReason = feeCancelSchema.safeParse({
      id: UUID,
      cancelReason: "a".repeat(301),
      expectedUpdatedAt: payment.expectedUpdatedAt,
    });
    expectInvalid(longReason);
    if (!longReason.success) {
      expect(longReason.error.issues[0]?.message).toBe(
        "O motivo do cancelamento deve ter no máximo 300 caracteres.",
      );
    }
  });
});

describe("parseAdminFeeFilters / parseResidentFeeFilters", () => {
  it("retorna filtros padrão quando vazios", () => {
    expect(parseAdminFeeFilters({})).toEqual({
      q: "",
      status: "all",
      competence: null,
      unitId: null,
    });
    expect(parseResidentFeeFilters({})).toEqual({
      status: "all",
      unitId: null,
    });
  });

  it("normaliza busca, status, competência e unidade", () => {
    expect(
      parseAdminFeeFilters({
        q: "  condomínio  ",
        status: "VENCIDA",
        competence: "2026-03",
        unit: UUID,
      }),
    ).toEqual({
      q: "condomínio",
      status: "VENCIDA",
      competence: "2026-03",
      unitId: UUID,
    });
  });

  it("usa o primeiro valor de parâmetros repetidos", () => {
    expect(
      parseAdminFeeFilters({
        q: ["primeiro", "segundo"],
        status: ["PAGA", "PENDENTE"],
        competence: ["2026-03", "2026-04"],
        unit: [UUID, OTHER_UUID],
      }),
    ).toEqual({
      q: "primeiro",
      status: "PAGA",
      competence: "2026-03",
      unitId: UUID,
    });
  });

  it("descarta valores inválidos e limita a busca a 100 caracteres", () => {
    expect(
      parseAdminFeeFilters({
        q: `  ${"a".repeat(120)}  `,
        status: "INVALIDO",
        competence: "2026-13",
        unit: "nao-e-uuid",
      }),
    ).toEqual({
      q: "a".repeat(100),
      status: "all",
      competence: null,
      unitId: null,
    });
  });

  it("filtra taxas do morador apenas por status e unidade", () => {
    expect(
      parseResidentFeeFilters({ status: "PAGA", unit: OTHER_UUID }),
    ).toEqual({ status: "PAGA", unitId: OTHER_UUID });
    expect(
      parseResidentFeeFilters({ status: "x", unit: ["invalido", UUID] }),
    ).toEqual({ status: "all", unitId: null });
  });
});
