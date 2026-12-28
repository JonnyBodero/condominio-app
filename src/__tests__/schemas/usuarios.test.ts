import {
  MANAGED_USER_ROLES,
  userCreateFormSchema,
  userCreateSchema,
  userIdSchema,
  userRoleUpdateSchema,
  userStatusActionSchema,
} from "@/app/(painel)/usuarios/schema";

const UUID = "3f2b0c9e-6c1d-4a4e-9a2b-1c2d3e4f5a6b";
const expectedUpdatedAt = "2026-03-10T12:00:00.000Z";

describe("schemas de usuários", () => {
  it("expõe os papéis gerenciáveis", () => {
    expect(MANAGED_USER_ROLES).toEqual([
      "ADMIN",
      "FUNCIONARIO",
      "MORADOR",
    ]);
  });

  it("aceita convite por e-mail sem senha", () => {
    expect(
      userCreateFormSchema.safeParse({
        name: "Ana Silva",
        email: "ana@example.com",
        role: "FUNCIONARIO",
        mode: "INVITE",
      }).success,
    ).toBe(true);
  });

  it("exige senha mínima no modo de criação ativa", () => {
    const invalid = userCreateSchema.safeParse({
      name: "Ana Silva",
      email: "ana@example.com",
      role: "ADMIN",
      mode: "PASSWORD",
    });

    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.error.issues[0]?.path).toEqual(["password"]);
      expect(invalid.error.issues[0]?.message).toBe(
        "Informe uma senha com pelo menos 8 caracteres.",
      );
    }

    expect(
      userCreateSchema.safeParse({
        name: "Ana Silva",
        email: "ana@example.com",
        role: "ADMIN",
        mode: "PASSWORD",
        password: "secret123",
      }).success,
    ).toBe(true);
  });

  it("aplica papel e modo padrão no schema de servidor", () => {
    expect(
      userCreateSchema.parse({
        name: "Ana Silva",
        email: "ana@example.com",
      }),
    ).toMatchObject({ role: "MORADOR", mode: "INVITE" });
  });

  it("valida atualização de papel e status", () => {
    expect(
      userRoleUpdateSchema.safeParse({
        id: UUID,
        role: "FUNCIONARIO",
        expectedUpdatedAt,
      }).success,
    ).toBe(true);
    expect(
      userRoleUpdateSchema.safeParse({
        id: UUID,
        role: "INVALIDO",
        expectedUpdatedAt,
      }).success,
    ).toBe(false);
    expect(
      userStatusActionSchema.safeParse({
        id: UUID,
        expectedUpdatedAt,
      }).success,
    ).toBe(true);
    expect(userIdSchema.safeParse({ id: "x" }).success).toBe(false);
  });
});
