import {
  NOTICE_SITUATIONS,
  formatDateTimeLocalInput,
  getNoticeSituation,
  isUuid,
  noticeCreateSchema,
  noticeFormSchema,
  noticeIdSchema,
  noticeStatusActionSchema,
  noticeUpdateSchema,
  parseBrazilDateTime,
  parseNoticeFilters,
} from "@/app/(painel)/avisos/schema";

const UUID = "3f2b0c9e-6c1d-4a4e-9a2b-1c2d3e4f5a6b";
const OTHER_UUID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function expectInvalid(
  result: { success: boolean; error?: { issues: unknown[] } },
): void {
  expect(result.success).toBe(false);
}

describe("parseBrazilDateTime", () => {
  it("interpreta datetime-local como horário de São Paulo (UTC-3)", () => {
    expect(parseBrazilDateTime("2026-12-28T10:30")?.toISOString()).toBe(
      "2026-12-28T13:30:00.000Z",
    );
    expect(parseBrazilDateTime(" 2026-12-28T10:30:45 ")?.toISOString()).toBe(
      "2026-12-28T13:30:45.000Z",
    );
    expect(parseBrazilDateTime("2026-01-01T00:00")?.toISOString()).toBe(
      "2026-01-01T03:00:00.000Z",
    );
  });

  it.each([
    "",
    "abc",
    "2026-12-28 10:30",
    "2026-12-28T10:30:00.000",
    "2026-13-01T10:00",
    "2026-00-10T10:00",
    "2026-12-32T10:00",
    "2026-12-28T24:00",
    "2026-12-28T10:60",
    "2026-12-28T10:30:60",
    "2025-02-29T10:00",
    "2026-02-29T10:00",
  ])("retorna null para %s", (value) => {
    expect(parseBrazilDateTime(value)).toBeNull();
  });

  it("aceita 29 de fevereiro em ano bissexto", () => {
    expect(parseBrazilDateTime("2024-02-29T12:00")?.toISOString()).toBe(
      "2024-02-29T15:00:00.000Z",
    );
  });
});

describe("formatDateTimeLocalInput", () => {
  it("formata um ISO para o fuso de São Paulo em datetime-local", () => {
    expect(formatDateTimeLocalInput("2026-12-28T13:30:00.000Z")).toBe(
      "2026-12-28T10:30",
    );
    expect(formatDateTimeLocalInput("2026-12-28T03:00:00.000Z")).toBe(
      "2026-12-28T00:00",
    );
  });

  it("retorna string vazia para valores ausentes ou inválidos", () => {
    expect(formatDateTimeLocalInput(null)).toBe("");
    expect(formatDateTimeLocalInput(undefined)).toBe("");
    expect(formatDateTimeLocalInput("")).toBe("");
    expect(formatDateTimeLocalInput("nao-e-data")).toBe("");
  });
});

describe("getNoticeSituation", () => {
  const now = new Date("2026-12-28T12:00:00.000Z");

  it("marca como expirado aviso publicado cuja validade já passou ou é agora", () => {
    expect(
      getNoticeSituation(
        "PUBLICADO",
        new Date("2026-12-28T11:59:59.000Z"),
        now,
      ),
    ).toBe("EXPIRADO");
    expect(
      getNoticeSituation("PUBLICADO", new Date("2026-12-28T12:00:00.000Z"), now),
    ).toBe("EXPIRADO");
  });

  it("mantém publicado quando a validade está no futuro ou é nula", () => {
    expect(
      getNoticeSituation(
        "PUBLICADO",
        new Date("2026-12-28T12:00:01.000Z"),
        now,
      ),
    ).toBe("PUBLICADO");
    expect(getNoticeSituation("PUBLICADO", null, now)).toBe("PUBLICADO");
  });

  it("não altera situação de avisos não publicados", () => {
    const expired = new Date("2026-12-01T00:00:00.000Z");

    expect(getNoticeSituation("RASCUNHO", expired, now)).toBe("RASCUNHO");
    expect(getNoticeSituation("DESPUBLICADO", expired, now)).toBe(
      "DESPUBLICADO",
    );
  });

  it("expõe as situações de aviso", () => {
    expect(NOTICE_SITUATIONS).toEqual([
      "RASCUNHO",
      "PUBLICADO",
      "DESPUBLICADO",
      "EXPIRADO",
    ]);
  });

  it("valida UUID", () => {
    expect(isUuid(UUID)).toBe(true);
    expect(isUuid("x")).toBe(false);
  });
});

describe("schemas de avisos", () => {
  const validForm = {
    title: "  Manutenção do elevador  ",
    content: "  O elevador ficará parado na terça-feira para manutenção.  ",
    expiresAt: "2026-12-31T18:00",
  };

  it("aceita formulário válido e aplica trim", () => {
    expect(noticeFormSchema.parse(validForm)).toEqual({
      title: "Manutenção do elevador",
      content: "O elevador ficará parado na terça-feira para manutenção.",
      expiresAt: "2026-12-31T18:00",
    });
  });

  it("aceita validade vazia", () => {
    expect(
      noticeFormSchema.safeParse({ ...validForm, expiresAt: "" }).success,
    ).toBe(true);
  });

  it("rejeita título, conteúdo e validade inválidos", () => {
    const shortTitle = noticeFormSchema.safeParse({
      ...validForm,
      title: "ab",
    });
    expectInvalid(shortTitle);
    if (!shortTitle.success) {
      expect(shortTitle.error.issues[0]?.message).toBe(
        "O título deve ter pelo menos 3 caracteres.",
      );
    }

    const longTitle = noticeFormSchema.safeParse({
      ...validForm,
      title: "a".repeat(121),
    });
    expectInvalid(longTitle);
    if (!longTitle.success) {
      expect(longTitle.error.issues[0]?.message).toBe(
        "O título deve ter no máximo 120 caracteres.",
      );
    }

    const shortContent = noticeFormSchema.safeParse({
      ...validForm,
      content: "curto",
    });
    expectInvalid(shortContent);
    if (!shortContent.success) {
      expect(shortContent.error.issues[0]?.message).toBe(
        "O conteúdo deve ter pelo menos 10 caracteres.",
      );
    }

    const longContent = noticeFormSchema.safeParse({
      ...validForm,
      content: "a".repeat(5001),
    });
    expectInvalid(longContent);
    if (!longContent.success) {
      expect(longContent.error.issues[0]?.message).toBe(
        "O conteúdo deve ter no máximo 5000 caracteres.",
      );
    }

    const invalidExpiry = noticeFormSchema.safeParse({
      ...validForm,
      expiresAt: "2026-12-31 18:00",
    });
    expectInvalid(invalidExpiry);
    if (!invalidExpiry.success) {
      expect(invalidExpiry.error.issues[0]?.message).toBe(
        "Informe uma data e hora de validade válidas.",
      );
    }
  });

  it("valida criação, atualização, id e ação de status", () => {
    expect(
      noticeCreateSchema.safeParse({ ...validForm, publish: true }).success,
    ).toBe(true);
    expect(noticeCreateSchema.safeParse(validForm).success).toBe(false);

    expect(
      noticeUpdateSchema.safeParse({
        ...validForm,
        id: UUID,
        expectedUpdatedAt: "2026-12-28T12:00:00.000Z",
      }).success,
    ).toBe(true);

    const invalidUpdate = noticeUpdateSchema.safeParse({
      ...validForm,
      id: "x",
      expectedUpdatedAt: "2026-12-28T12:00:00.000Z",
    });
    expectInvalid(invalidUpdate);
    if (!invalidUpdate.success) {
      expect(invalidUpdate.error.issues[0]?.message).toBe("Aviso inválido.");
    }

    expect(
      noticeUpdateSchema.safeParse({
        ...validForm,
        id: UUID,
        expectedUpdatedAt: "invalida",
      }).success,
    ).toBe(false);

    expect(noticeIdSchema.safeParse({ id: OTHER_UUID }).success).toBe(true);
    expect(noticeIdSchema.safeParse({ id: "x" }).success).toBe(false);

    expect(
      noticeStatusActionSchema.safeParse({
        id: UUID,
        expectedUpdatedAt: "2026-12-28T12:00:00.000Z",
      }).success,
    ).toBe(true);
    expect(
      noticeStatusActionSchema.safeParse({ id: UUID, expectedUpdatedAt: "" })
        .success,
    ).toBe(false);
  });
});

describe("parseNoticeFilters", () => {
  it("retorna filtros padrão quando vazios", () => {
    expect(parseNoticeFilters({})).toEqual({ q: "", situation: "all" });
  });

  it("normaliza busca e situação válidas", () => {
    expect(
      parseNoticeFilters({
        q: ["  elevador  ", "outro"],
        situation: "EXPIRADO",
      }),
    ).toEqual({ q: "elevador", situation: "EXPIRADO" });
  });

  it("descarta situação inválida e limita a busca a 100 caracteres", () => {
    expect(
      parseNoticeFilters({
        q: ` ${"a".repeat(120)} `,
        situation: "INVALIDA",
      }),
    ).toEqual({ q: "a".repeat(100), situation: "all" });
  });
});
