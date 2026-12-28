import {
  UNIT_STATUSES,
  UNIT_STATUS_FILTERS,
  parseUnitFilters,
  unitDeleteSchema,
  unitFormSchema,
  unitStatusActionSchema,
  unitUpdateSchema,
} from "@/app/(painel)/unidades/schema";

const UUID = "3f2b0c9e-6c1d-4a4e-9a2b-1c2d3e4f5a6b";

function expectInvalid(
  result: { success: boolean; error?: { issues: unknown[] } },
): void {
  expect(result.success).toBe(false);
}

describe("parseUnitFilters", () => {
  it("retorna filtros padrão quando vazios", () => {
    expect(parseUnitFilters({})).toEqual({ q: "", status: "all" });
  });

  it("normaliza busca e status válidos", () => {
    expect(
      parseUnitFilters({
        q: ["  101  ", "outro"],
        status: "INATIVA",
      }),
    ).toEqual({ q: "101", status: "INATIVA" });
  });

  it("descarta status inválido e limita a busca a 100 caracteres", () => {
    expect(
      parseUnitFilters({
        q: ` ${"a".repeat(120)} `,
        status: "INVALIDO",
      }),
    ).toEqual({ q: "a".repeat(100), status: "all" });
  });

  it("expõe os status de unidade", () => {
    expect(UNIT_STATUSES).toEqual(["ATIVA", "INATIVA"]);
    expect(UNIT_STATUS_FILTERS).toEqual(["all", "ATIVA", "INATIVA"]);
  });
});

describe("unitFormSchema", () => {
  it("aceita unidade válida e aplica trim", () => {
    expect(
      unitFormSchema.parse({
        identification: "  101  ",
        block: "  A  ",
        floor: "  2 ",
        notes: "  Cobertura  ",
      }),
    ).toEqual({
      identification: "101",
      block: "A",
      floor: "2",
      notes: "Cobertura",
    });
  });

  it.each(["", "0", "-1", "12", "-2147483648", "2147483647"])(
    "aceita o andar %s",
    (floor) => {
      expect(
        unitFormSchema.safeParse({
          identification: "101",
          block: "",
          floor,
          notes: "",
        }).success,
      ).toBe(true);
    },
  );

  it.each(["1.5", "abc", "2a", "2147483648", "-2147483649"])(
    "rejeita o andar %s",
    (floor) => {
      const result = unitFormSchema.safeParse({
        identification: "101",
        block: "",
        floor,
        notes: "",
      });
      expectInvalid(result);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(
          "Andar deve ser um número inteiro.",
        );
      }
    },
  );

  it("rejeita identificação, bloco e observações acima dos limites", () => {
    const shortId = unitFormSchema.safeParse({
      identification: " 1 ",
      block: "",
      floor: "",
      notes: "",
    });
    expectInvalid(shortId);
    if (!shortId.success) {
      expect(shortId.error.issues[0]?.message).toBe(
        "A identificação deve ter pelo menos 2 caracteres.",
      );
    }

    const longId = unitFormSchema.safeParse({
      identification: "a".repeat(31),
      block: "",
      floor: "",
      notes: "",
    });
    expectInvalid(longId);
    if (!longId.success) {
      expect(longId.error.issues[0]?.message).toBe(
        "A identificação deve ter no máximo 30 caracteres.",
      );
    }

    const longBlock = unitFormSchema.safeParse({
      identification: "101",
      block: "a".repeat(31),
      floor: "",
      notes: "",
    });
    expectInvalid(longBlock);
    if (!longBlock.success) {
      expect(longBlock.error.issues[0]?.message).toBe(
        "O bloco deve ter no máximo 30 caracteres.",
      );
    }

    const longNotes = unitFormSchema.safeParse({
      identification: "101",
      block: "",
      floor: "",
      notes: "a".repeat(501),
    });
    expectInvalid(longNotes);
    if (!longNotes.success) {
      expect(longNotes.error.issues[0]?.message).toBe(
        "As observações devem ter no máximo 500 caracteres.",
      );
    }
  });
});

describe("schemas de atualização e ações de unidade", () => {
  const expectedUpdatedAt = "2026-03-10T12:00:00.000Z";

  it("valida atualização de unidade", () => {
    expect(
      unitUpdateSchema.safeParse({
        id: UUID,
        identification: "101",
        block: "",
        floor: "",
        notes: "",
        expectedUpdatedAt,
      }).success,
    ).toBe(true);

    const invalidId = unitUpdateSchema.safeParse({
      id: "x",
      identification: "101",
      block: "",
      floor: "",
      notes: "",
      expectedUpdatedAt,
    });
    expectInvalid(invalidId);
    if (!invalidId.success) {
      expect(invalidId.error.issues[0]?.message).toBe("Unidade inválida.");
    }

    expect(
      unitUpdateSchema.safeParse({
        id: UUID,
        identification: "101",
        block: "",
        floor: "",
        notes: "",
        expectedUpdatedAt: "invalida",
      }).success,
    ).toBe(false);
  });

  it("valida ação de status e exclusão", () => {
    expect(
      unitStatusActionSchema.safeParse({
        id: UUID,
        status: "INATIVA",
        expectedUpdatedAt,
      }).success,
    ).toBe(true);

    expect(
      unitStatusActionSchema.safeParse({
        id: UUID,
        status: "INVALIDO",
        expectedUpdatedAt,
      }).success,
    ).toBe(false);

    expect(
      unitStatusActionSchema.safeParse({
        id: UUID,
        status: "ATIVA",
        expectedUpdatedAt: "",
      }).success,
    ).toBe(false);

    expect(unitDeleteSchema.safeParse({ id: UUID }).success).toBe(true);
    const invalidDelete = unitDeleteSchema.safeParse({ id: "x" });
    expectInvalid(invalidDelete);
    if (!invalidDelete.success) {
      expect(invalidDelete.error.issues[0]?.message).toBe("Unidade inválida.");
    }
  });
});
