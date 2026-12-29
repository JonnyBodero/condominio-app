import { hashPassword, verifyPassword } from "@/lib/password";

describe("hashPassword / verifyPassword", () => {
  it("gera hash scrypt com sal aleatório e verifica a senha correta", async () => {
    const hash = await hashPassword("SenhaForte123!");

    expect(hash).toMatch(/^scrypt\$16384\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    await expect(verifyPassword("SenhaForte123!", hash)).resolves.toBe(true);
  });

  it("rejeita senha incorreta", async () => {
    const hash = await hashPassword("SenhaForte123!");

    await expect(verifyPassword("SenhaErrada", hash)).resolves.toBe(false);
  });

  it("usa sal diferente a cada geração para a mesma senha", async () => {
    const first = await hashPassword("MesmaSenha123");
    const second = await hashPassword("MesmaSenha123");

    expect(first).not.toBe(second);
    await expect(verifyPassword("MesmaSenha123", first)).resolves.toBe(true);
    await expect(verifyPassword("MesmaSenha123", second)).resolves.toBe(true);
  });

  it.each([null, undefined, "", "invalido", "scrypt$x$8$1$abc$def"])(
    "retorna false para hash ausente ou malformado: %s",
    async (hash) => {
      await expect(verifyPassword("qualquer", hash)).resolves.toBe(false);
    },
  );

  it("retorna false para parâmetros de custo fora dos limites", async () => {
    const hash = "scrypt$1$8$1$0123456789abcdef0123456789abcdef$" + "a".repeat(128);

    await expect(verifyPassword("senha", hash)).resolves.toBe(false);
  });
});
