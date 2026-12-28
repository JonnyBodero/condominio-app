import {
  ALLOWED_OCCURRENCE_TRANSITIONS,
  OCCURRENCE_CATEGORIES,
  OCCURRENCE_PRIORITIES,
  OCCURRENCE_STATUSES,
  getAllowedOccurrenceTransitions,
  isUuid,
  isValidOccurrenceTransition,
  occurrenceAdminCreateSchema,
  occurrenceCancelFormSchema,
  occurrenceCancelSchema,
  occurrenceCommentCreateSchema,
  occurrenceCommentFormSchema,
  occurrencePriorityFormSchema,
  occurrencePriorityUpdateSchema,
  occurrenceResidentCreateSchema,
  occurrenceStatusChangeFormSchema,
  occurrenceStatusChangeSchema,
  parseAdminOccurrenceFilters,
  parseResidentOccurrenceFilters,
} from "@/app/(painel)/ocorrencias/schema";

const UUID = "3f2b0c9e-6c1d-4a4e-9a2b-1c2d3e4f5a6b";
const OTHER_UUID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function expectInvalid(
  result: { success: boolean; error?: { issues: unknown[] } },
): void {
  expect(result.success).toBe(false);
}

describe("regras de transição de ocorrências", () => {
  it("define as transições permitidas por status", () => {
    expect(ALLOWED_OCCURRENCE_TRANSITIONS).toEqual({
      ABERTA: ["EM_ANDAMENTO", "CANCELADA"],
      EM_ANDAMENTO: ["RESOLVIDA", "CANCELADA"],
      RESOLVIDA: ["EM_ANDAMENTO", "CANCELADA"],
      CANCELADA: [],
    });

    expect(getAllowedOccurrenceTransitions("ABERTA")).toEqual([
      "EM_ANDAMENTO",
      "CANCELADA",
    ]);
    expect(getAllowedOccurrenceTransitions("CANCELADA")).toEqual([]);
  });

  it("valida transições entre todos os status", () => {
    const allowed: [string, string][] = [
      ["ABERTA", "EM_ANDAMENTO"],
      ["ABERTA", "CANCELADA"],
      ["EM_ANDAMENTO", "RESOLVIDA"],
      ["EM_ANDAMENTO", "CANCELADA"],
      ["RESOLVIDA", "EM_ANDAMENTO"],
      ["RESOLVIDA", "CANCELADA"],
    ];

    for (const from of OCCURRENCE_STATUSES) {
      for (const to of OCCURRENCE_STATUSES) {
        const expected = allowed.some(
          ([allowedFrom, allowedTo]) =>
            allowedFrom === from && allowedTo === to,
        );

        expect(isValidOccurrenceTransition(from, to)).toBe(expected);
      }
    }
  });

  it("não permite sair de ocorrência cancelada nem reabrir para aberta", () => {
    for (const to of OCCURRENCE_STATUSES) {
      expect(isValidOccurrenceTransition("CANCELADA", to)).toBe(false);
    }

    expect(isValidOccurrenceTransition("EM_ANDAMENTO", "ABERTA")).toBe(false);
    expect(isValidOccurrenceTransition("RESOLVIDA", "ABERTA")).toBe(false);
    expect(isValidOccurrenceTransition("ABERTA", "ABERTA")).toBe(false);
  });

  it("expõe as listas de categorias, prioridades e status", () => {
    expect(OCCURRENCE_CATEGORIES).toEqual([
      "MANUTENCAO",
      "LIMPEZA",
      "SEGURANCA",
      "BARULHO",
      "OUTROS",
    ]);
    expect(OCCURRENCE_PRIORITIES).toEqual(["BAIXA", "MEDIA", "ALTA"]);
    expect(OCCURRENCE_STATUSES).toEqual([
      "ABERTA",
      "EM_ANDAMENTO",
      "RESOLVIDA",
      "CANCELADA",
    ]);
  });

  it("valida UUID", () => {
    expect(isUuid(UUID)).toBe(true);
    expect(isUuid("nao-e-uuid")).toBe(false);
  });
});

describe("schemas de criação de ocorrência", () => {
  const residentInput = {
    unitId: UUID,
    category: "MANUTENCAO" as const,
    title: "  Vazamento na garagem  ",
    description: "  Há um vazamento de água na vaga 12.  ",
  };

  it("aceita ocorrência de morador válida e aplica trim", () => {
    expect(occurrenceResidentCreateSchema.parse(residentInput)).toEqual({
      unitId: UUID,
      category: "MANUTENCAO",
      title: "Vazamento na garagem",
      description: "Há um vazamento de água na vaga 12.",
    });
  });

  it("rejeita unidade, categoria, título e descrição inválidos do morador", () => {
    const invalidUnit = occurrenceResidentCreateSchema.safeParse({
      ...residentInput,
      unitId: "x",
    });
    expectInvalid(invalidUnit);
    if (!invalidUnit.success) {
      expect(invalidUnit.error.issues[0]?.message).toBe(
        "Selecione a unidade.",
      );
    }

    const invalidCategory = occurrenceResidentCreateSchema.safeParse({
      ...residentInput,
      category: "INVALIDA",
    });
    expectInvalid(invalidCategory);

    const shortTitle = occurrenceResidentCreateSchema.safeParse({
      ...residentInput,
      title: "  ab  ",
    });
    expectInvalid(shortTitle);
    if (!shortTitle.success) {
      expect(shortTitle.error.issues[0]?.message).toBe(
        "O título deve ter pelo menos 3 caracteres.",
      );
    }

    const longTitle = occurrenceResidentCreateSchema.safeParse({
      ...residentInput,
      title: "a".repeat(121),
    });
    expectInvalid(longTitle);
    if (!longTitle.success) {
      expect(longTitle.error.issues[0]?.message).toBe(
        "O título deve ter no máximo 120 caracteres.",
      );
    }

    const shortDescription = occurrenceResidentCreateSchema.safeParse({
      ...residentInput,
      description: "curta",
    });
    expectInvalid(shortDescription);
    if (!shortDescription.success) {
      expect(shortDescription.error.issues[0]?.message).toBe(
        "A descrição deve ter pelo menos 10 caracteres.",
      );
    }

    const longDescription = occurrenceResidentCreateSchema.safeParse({
      ...residentInput,
      description: "a".repeat(2001),
    });
    expectInvalid(longDescription);
    if (!longDescription.success) {
      expect(longDescription.error.issues[0]?.message).toBe(
        "A descrição deve ter no máximo 2000 caracteres.",
      );
    }
  });

  it("aceita ocorrência administrativa sem unidade e com prioridade", () => {
    const adminInput = {
      unitId: "",
      category: "SEGURANCA" as const,
      priority: "ALTA" as const,
      title: "Portão sem trava",
      description: "O portão da entrada está sem trava há dois dias.",
    };

    expect(
      occurrenceAdminCreateSchema.safeParse(adminInput).success,
    ).toBe(true);
    expect(
      occurrenceAdminCreateSchema.safeParse({
        ...adminInput,
        unitId: UUID,
      }).success,
    ).toBe(true);
  });

  it("rejeita unidade não vazia inválida, prioridade e categoria inválidas do admin", () => {
    const base = {
      unitId: "",
      category: "SEGURANCA" as const,
      priority: "ALTA" as const,
      title: "Portão sem trava",
      description: "O portão da entrada está sem trava há dois dias.",
    };

    const invalidUnit = occurrenceAdminCreateSchema.safeParse({
      ...base,
      unitId: "invalida",
    });
    expectInvalid(invalidUnit);
    if (!invalidUnit.success) {
      expect(invalidUnit.error.issues[0]?.message).toBe(
        "Selecione uma unidade válida.",
      );
    }

    expect(
      occurrenceAdminCreateSchema.safeParse({ ...base, priority: "URGENTE" })
        .success,
    ).toBe(false);
    expect(
      occurrenceAdminCreateSchema.safeParse({ ...base, category: "X" }).success,
    ).toBe(false);
  });
});

describe("schemas de andamento, prioridade, comentário e cancelamento", () => {
  const expectedUpdatedAt = "2026-03-10T12:00:00.000Z";

  it("valida mudança de status e observação", () => {
    expect(
      occurrenceStatusChangeFormSchema.safeParse({
        toStatus: "EM_ANDAMENTO",
        note: "",
      }).success,
    ).toBe(true);

    expect(
      occurrenceStatusChangeFormSchema.safeParse({
        toStatus: "INVALIDO",
        note: "",
      }).success,
    ).toBe(false);

    const longNote = occurrenceStatusChangeFormSchema.safeParse({
      toStatus: "RESOLVIDA",
      note: "a".repeat(501),
    });
    expectInvalid(longNote);
    if (!longNote.success) {
      expect(longNote.error.issues[0]?.message).toBe(
        "A observação deve ter no máximo 500 caracteres.",
      );
    }

    expect(
      occurrenceStatusChangeSchema.safeParse({
        id: UUID,
        toStatus: "RESOLVIDA",
        note: "  Resolvido  ",
        expectedUpdatedAt,
      }).success,
    ).toBe(true);

    expect(
      occurrenceStatusChangeSchema.safeParse({
        id: "x",
        toStatus: "RESOLVIDA",
        note: "",
        expectedUpdatedAt,
      }).success,
    ).toBe(false);

    expect(
      occurrenceStatusChangeSchema.safeParse({
        id: UUID,
        toStatus: "RESOLVIDA",
        note: "",
        expectedUpdatedAt: "invalida",
      }).success,
    ).toBe(false);
  });

  it("valida prioridade e atualização de prioridade", () => {
    expect(
      occurrencePriorityFormSchema.safeParse({ priority: "MEDIA" }).success,
    ).toBe(true);
    expect(
      occurrencePriorityFormSchema.safeParse({ priority: "X" }).success,
    ).toBe(false);

    expect(
      occurrencePriorityUpdateSchema.safeParse({
        id: UUID,
        priority: "BAIXA",
        expectedUpdatedAt,
      }).success,
    ).toBe(true);
    expect(
      occurrencePriorityUpdateSchema.safeParse({
        id: UUID,
        priority: "BAIXA",
        expectedUpdatedAt: "",
      }).success,
    ).toBe(false);
  });

  it("valida comentário e criação de comentário", () => {
    expect(
      occurrenceCommentFormSchema.parse({ content: "  Aguardando peça  " }),
    ).toEqual({ content: "Aguardando peça" });

    const empty = occurrenceCommentFormSchema.safeParse({ content: "   " });
    expectInvalid(empty);
    if (!empty.success) {
      expect(empty.error.issues[0]?.message).toBe("Escreva um comentário.");
    }

    const long = occurrenceCommentFormSchema.safeParse({
      content: "a".repeat(1001),
    });
    expectInvalid(long);
    if (!long.success) {
      expect(long.error.issues[0]?.message).toBe(
        "O comentário deve ter no máximo 1000 caracteres.",
      );
    }

    expect(
      occurrenceCommentCreateSchema.safeParse({
        occurrenceId: UUID,
        content: "Ok",
      }).success,
    ).toBe(true);
    expect(
      occurrenceCommentCreateSchema.safeParse({
        occurrenceId: "x",
        content: "Ok",
      }).success,
    ).toBe(false);
  });

  it("valida cancelamento com e sem observação", () => {
    expect(occurrenceCancelFormSchema.safeParse({ note: "" }).success).toBe(
      true,
    );
    expect(
      occurrenceCancelFormSchema.safeParse({ note: "a".repeat(501) }).success,
    ).toBe(false);

    expect(
      occurrenceCancelSchema.safeParse({ id: OTHER_UUID, note: "Duplicada" })
        .success,
    ).toBe(true);
    expect(
      occurrenceCancelSchema.safeParse({ id: "x", note: "" }).success,
    ).toBe(false);
  });
});

describe("parseResidentOccurrenceFilters / parseAdminOccurrenceFilters", () => {
  it("retorna filtros padrão quando vazios", () => {
    expect(parseResidentOccurrenceFilters({})).toEqual({
      status: "all",
      unitId: null,
    });
    expect(parseAdminOccurrenceFilters({})).toEqual({
      q: "",
      status: "all",
      category: "all",
      priority: "all",
      unitId: null,
    });
  });

  it("normaliza filtros válidos e usa o primeiro valor de arrays", () => {
    expect(
      parseAdminOccurrenceFilters({
        q: ["  vazamento  ", "outro"],
        status: ["ABERTA", "RESOLVIDA"],
        category: ["MANUTENCAO", "LIMPEZA"],
        priority: ["ALTA", "BAIXA"],
        unit: [UUID, OTHER_UUID],
      }),
    ).toEqual({
      q: "vazamento",
      status: "ABERTA",
      category: "MANUTENCAO",
      priority: "ALTA",
      unitId: UUID,
    });

    expect(
      parseResidentOccurrenceFilters({
        status: "EM_ANDAMENTO",
        unit: UUID,
      }),
    ).toEqual({ status: "EM_ANDAMENTO", unitId: UUID });
  });

  it("cai para valores padrão e limita a busca a 100 caracteres", () => {
    expect(
      parseAdminOccurrenceFilters({
        q: ` ${"x".repeat(150)} `,
        status: "INVALIDO",
        category: "INVALIDA",
        priority: "INVALIDA",
        unit: "invalida",
      }),
    ).toEqual({
      q: "x".repeat(100),
      status: "all",
      category: "all",
      priority: "all",
      unitId: null,
    });

    expect(
      parseResidentOccurrenceFilters({ status: "x", unit: "invalida" }),
    ).toEqual({ status: "all", unitId: null });
  });
});
