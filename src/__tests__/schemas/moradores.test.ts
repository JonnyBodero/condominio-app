import {
  RESIDENT_LINK_TYPES,
  RESIDENT_STATUS_FILTERS,
  addResidentLinkSchema,
  parseResidentFilters,
  removeResidentLinkSchema,
  residentCreateFormSchema,
  residentCreateSchema,
  residentEditFormSchema,
  residentIdSchema,
  residentLinkSchema,
  residentStatusActionSchema,
  residentUpdateSchema,
} from "@/app/(painel)/moradores/schema";

const UUID = "3f2b0c9e-6c1d-4a4e-9a2b-1c2d3e4f5a6b";
const OTHER_UUID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function expectInvalid(
  result: { success: boolean; error?: { issues: unknown[] } },
): void {
  expect(result.success).toBe(false);
}

describe("parseResidentFilters", () => {
  it("retorna filtros padrão quando vazios", () => {
    expect(parseResidentFilters({})).toEqual({
      q: "",
      status: "all",
      unitId: null,
    });
  });

  it("normaliza busca, status e unidade", () => {
    expect(
      parseResidentFilters({
        q: ["  Ana  ", "outro"],
        status: "ATIVO",
        unit: UUID,
      }),
    ).toEqual({ q: "Ana", status: "ATIVO", unitId: UUID });
  });

  it("descarta valores inválidos e limita a busca a 100 caracteres", () => {
    expect(
      parseResidentFilters({
        q: ` ${"a".repeat(130)} `,
        status: "INVALIDO",
        unit: "nao-e-uuid",
      }),
    ).toEqual({ q: "a".repeat(100), status: "all", unitId: null });
  });

  it("expõe os filtros de status e tipos de vínculo", () => {
    expect(RESIDENT_STATUS_FILTERS).toEqual([
      "all",
      "CONVITE_PENDENTE",
      "ATIVO",
      "INATIVO",
    ]);
    expect(RESIDENT_LINK_TYPES).toEqual([
      "PROPRIETARIO",
      "LOCATARIO",
      "RESPONSAVEL",
    ]);
  });
});

describe("validações de telefone e vínculos", () => {
  it.each([
    "",
    "(11) 99999-8888",
    "11 3333-4444",
    "+55 11 99999-8888",
    "5511999998888",
  ])("aceita o telefone %s", (phone) => {
    expect(
      residentEditFormSchema.safeParse({
        name: "Ana Silva",
        email: "ana@example.com",
        phone,
      }).success,
    ).toBe(true);
  });

  it.each([
    "123",
    "01199998888",
    "119999988",
    "telefone",
    "(11) 99999-888a",
    "+1 11 99999-8888",
  ])("rejeita o telefone %s", (phone) => {
    const result = residentEditFormSchema.safeParse({
      name: "Ana Silva",
      email: "ana@example.com",
      phone,
    });
    expectInvalid(result);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "Informe um telefone válido com DDD.",
      );
    }
  });

  it("valida o schema de vínculo", () => {
    expect(
      residentLinkSchema.safeParse({
        unitId: UUID,
        linkType: "PROPRIETARIO",
      }).success,
    ).toBe(true);

    expect(
      residentLinkSchema.safeParse({ unitId: "x", linkType: "PROPRIETARIO" })
        .success,
    ).toBe(false);
    expect(
      residentLinkSchema.safeParse({ unitId: UUID, linkType: "INVALIDO" })
        .success,
    ).toBe(false);
  });
});

describe("residentCreateFormSchema / residentCreateSchema", () => {
  const validForm = {
    name: "  Ana Silva  ",
    email: "  ana@example.com  ",
    phone: "(11) 99999-8888",
    mode: "INVITE" as const,
    links: [{ unitId: UUID, linkType: "PROPRIETARIO" as const }],
  };

  it("aceita cadastro completo válido e aplica trim", () => {
    expect(residentCreateFormSchema.parse(validForm)).toEqual({
      name: "Ana Silva",
      email: "ana@example.com",
      phone: "(11) 99999-8888",
      mode: "INVITE",
      links: [{ unitId: UUID, linkType: "PROPRIETARIO" }],
    });
  });

  it("exige senha mínima no modo de criação ativa com senha", () => {
    const missingPassword = residentCreateFormSchema.safeParse({
      ...validForm,
      mode: "PASSWORD",
    });
    expectInvalid(missingPassword);
    if (!missingPassword.success) {
      expect(missingPassword.error.issues[0]?.path).toEqual(["password"]);
      expect(missingPassword.error.issues[0]?.message).toBe(
        "Informe uma senha com pelo menos 8 caracteres.",
      );
    }

    expect(
      residentCreateFormSchema.safeParse({
        ...validForm,
        mode: "PASSWORD",
        password: "secret123",
      }).success,
    ).toBe(true);
  });

  it("aceita vínculos com tipos diferentes para a mesma unidade", () => {
    expect(
      residentCreateFormSchema.safeParse({
        ...validForm,
        links: [
          { unitId: UUID, linkType: "PROPRIETARIO" },
          { unitId: UUID, linkType: "RESPONSAVEL" },
        ],
      }).success,
    ).toBe(true);
  });

  it("rejeita vínculo duplicado apontando o índice do erro", () => {
    const result = residentCreateFormSchema.safeParse({
      ...validForm,
      links: [
        { unitId: UUID, linkType: "PROPRIETARIO" },
        { unitId: OTHER_UUID, linkType: "LOCATARIO" },
        { unitId: UUID, linkType: "PROPRIETARIO" },
      ],
    });

    expectInvalid(result);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["links", 2, "linkType"]);
      expect(result.error.issues[0]?.message).toBe(
        "Não repita o mesmo tipo de vínculo para a mesma unidade.",
      );
    }
  });

  it("rejeita nome, e-mail, telefone e excesso de vínculos", () => {
    const shortName = residentCreateFormSchema.safeParse({
      ...validForm,
      name: " A ",
    });
    expectInvalid(shortName);
    if (!shortName.success) {
      expect(shortName.error.issues[0]?.message).toBe(
        "O nome deve ter pelo menos 2 caracteres.",
      );
    }

    const longName = residentCreateFormSchema.safeParse({
      ...validForm,
      name: "a".repeat(121),
    });
    expectInvalid(longName);
    if (!longName.success) {
      expect(longName.error.issues[0]?.message).toBe(
        "O nome deve ter no máximo 120 caracteres.",
      );
    }

    const emptyEmail = residentCreateFormSchema.safeParse({
      ...validForm,
      email: "",
    });
    expectInvalid(emptyEmail);
    if (!emptyEmail.success) {
      expect(emptyEmail.error.issues[0]?.message).toBe("Informe o e-mail.");
    }

    const invalidEmail = residentCreateFormSchema.safeParse({
      ...validForm,
      email: "invalido",
    });
    expectInvalid(invalidEmail);
    if (!invalidEmail.success) {
      expect(invalidEmail.error.issues[0]?.message).toBe(
        "Informe um e-mail válido.",
      );
    }

    const longPhone = residentCreateFormSchema.safeParse({
      ...validForm,
      phone: "1".repeat(21),
    });
    expectInvalid(longPhone);

    const tooManyLinks = residentCreateFormSchema.safeParse({
      ...validForm,
      links: Array.from({ length: 51 }, (_, index) => ({
        unitId: UUID,
        linkType: (index % 2 === 0
          ? "PROPRIETARIO"
          : "LOCATARIO") as "PROPRIETARIO" | "LOCATARIO",
      })),
    });
    expectInvalid(tooManyLinks);
    if (!tooManyLinks.success) {
      expect(
        tooManyLinks.error.issues.some(
          (issue) => issue.message === "Informe no máximo 50 vínculos.",
        ),
      ).toBe(true);
    }
  });

  it("aceita criação no servidor sem telefone e sem vínculos", () => {
    expect(
      residentCreateSchema.safeParse({
        name: "Ana Silva",
        email: "ana@example.com",
      }).success,
    ).toBe(true);

    const duplicate = residentCreateSchema.safeParse({
      name: "Ana Silva",
      email: "ana@example.com",
      links: [
        { unitId: UUID, linkType: "PROPRIETARIO" },
        { unitId: UUID, linkType: "PROPRIETARIO" },
      ],
    });
    expectInvalid(duplicate);
    if (!duplicate.success) {
      expect(duplicate.error.issues[0]?.path).toEqual(["links", 1, "linkType"]);
    }
  });
});

describe("schemas de edição, vínculo e status do morador", () => {
  const expectedUpdatedAt = "2026-03-10T12:00:00.000Z";

  it("valida edição e atualização do morador", () => {
    expect(
      residentEditFormSchema.safeParse({
        name: "  Ana Silva  ",
        email: "  ana@example.com  ",
        phone: "",
      }),
    ).toEqual({
      success: true,
      data: { name: "Ana Silva", email: "ana@example.com", phone: "" },
    });

    expectInvalid(
      residentEditFormSchema.safeParse({
        name: "A",
        email: "ana@example.com",
        phone: "",
      }),
    );

    expect(
      residentUpdateSchema.safeParse({
        id: UUID,
        name: "Ana Silva",
        email: "ana@example.com",
        phone: "",
        expectedUpdatedAt,
      }).success,
    ).toBe(true);

    expect(
      residentUpdateSchema.safeParse({
        id: "x",
        name: "Ana Silva",
        email: "ana@example.com",
        phone: "",
        expectedUpdatedAt,
      }).success,
    ).toBe(false);

    expect(
      residentUpdateSchema.safeParse({
        id: UUID,
        name: "Ana Silva",
        email: "ana@example.com",
        phone: "",
        expectedUpdatedAt: "invalida",
      }).success,
    ).toBe(false);
  });

  it("valida adição, remoção e ações por id", () => {
    expect(
      addResidentLinkSchema.safeParse({
        residentId: UUID,
        unitId: OTHER_UUID,
        linkType: "LOCATARIO",
      }).success,
    ).toBe(true);

    expect(
      addResidentLinkSchema.safeParse({
        residentId: "x",
        unitId: OTHER_UUID,
        linkType: "LOCATARIO",
      }).success,
    ).toBe(false);

    expect(removeResidentLinkSchema.safeParse({ id: UUID }).success).toBe(
      true,
    );
    expect(removeResidentLinkSchema.safeParse({ id: "x" }).success).toBe(false);

    expect(residentIdSchema.safeParse({ id: UUID }).success).toBe(true);
    expect(residentIdSchema.safeParse({ id: "x" }).success).toBe(false);

    expect(
      residentStatusActionSchema.safeParse({
        id: UUID,
        expectedUpdatedAt,
      }).success,
    ).toBe(true);
    expect(
      residentStatusActionSchema.safeParse({
        id: UUID,
        expectedUpdatedAt: "",
      }).success,
    ).toBe(false);
  });
});
