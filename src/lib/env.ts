import "server-only";
import { z } from "zod";

/**
 * Conexão com o PostgreSQL local. No desenvolvimento, o docker-compose.yml
 * expõe o Postgres 16 em postgresql://condominio:condominio@localhost:5433/condominio
 * (porta host configurável via POSTGRES_PORT).
 */
const postgresUrl = z
  .string()
  .trim()
  .min(1, "DATABASE_URL é obrigatória")
  .refine(
    (value) =>
      value.startsWith("postgres://") || value.startsWith("postgresql://"),
    "DATABASE_URL deve começar com postgres:// ou postgresql://",
  );

const envSchema = z.object({
  DATABASE_URL: postgresUrl,
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

/**
 * Valida e retorna as variáveis de ambiente na primeira utilização
 * (lazy), evitando falhas durante o build quando ainda não há .env.
 */
export function getEnv(): Env {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsedEnv = envSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
  });

  if (!parsedEnv.success) {
    const issues = parsedEnv.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");

    throw new Error(`Variáveis de ambiente inválidas: ${issues}`);
  }

  cachedEnv = parsedEnv.data;
  return cachedEnv;
}

export const env: Env = new Proxy({} as Env, {
  get(_target, property) {
    return getEnv()[property as keyof Env];
  },
});
