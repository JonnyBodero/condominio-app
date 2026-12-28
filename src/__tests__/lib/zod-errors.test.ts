import { z } from "zod";

import { toFieldErrors } from "@/lib/zod-errors";

describe("toFieldErrors", () => {
  it("mapeia os problemas do Zod pelo caminho completo do campo", () => {
    const schema = z.object({
      email: z.string().email("E-mail inválido"),
      links: z.array(
        z.object({ unitId: z.string().uuid("Unidade inválida") }),
      ),
    });

    const result = schema.safeParse({
      email: "invalido",
      links: [{ unitId: "nao-e-uuid" }],
    });

    expect(result.success).toBe(false);

    if (result.success) {
      throw new Error("Parse deveria ter falhado");
    }

    expect(toFieldErrors(result.error)).toEqual({
      email: ["E-mail inválido"],
      "links.0.unitId": ["Unidade inválida"],
    });
  });

  it("agrupa múltiplos erros do mesmo campo e usa root quando não há caminho", () => {
    const schema = z.string().superRefine((_value, ctx) => {
      ctx.addIssue({ code: "custom", message: "Primeiro erro" });
      ctx.addIssue({ code: "custom", message: "Segundo erro" });
    });

    const result = schema.safeParse("valor");

    expect(result.success).toBe(false);

    if (result.success) {
      throw new Error("Parse deveria ter falhado");
    }

    expect(toFieldErrors(result.error)).toEqual({
      root: ["Primeiro erro", "Segundo erro"],
    });
  });

  it("retorna objeto vazio quando não existem problemas", () => {
    const result = z.string().safeParse("ok");

    expect(result.success).toBe(true);
  });
});
