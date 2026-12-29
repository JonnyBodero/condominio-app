import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { hashPassword } from "../lib/password";
import * as schema from "./schema";

const DEFAULT_ADMIN_EMAIL = "admin@condominio.local";
const DEFAULT_ADMIN_PASSWORD = "Admin@123456";

/** Carrega .env.local quando DATABASE_URL não foi informada no ambiente. */
function loadLocalEnv() {
  if (process.env.DATABASE_URL) {
    return;
  }

  try {
    const content = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");

    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        continue;
      }

      const separator = trimmed.indexOf("=");
      if (separator === -1) {
        continue;
      }

      const key = trimmed.slice(0, separator).trim();
      const value = trimmed
        .slice(separator + 1)
        .trim()
        .replace(/^["']|["']$/g, "");

      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // .env.local é opcional quando DATABASE_URL vem do ambiente.
  }
}

async function seed() {
  loadLocalEnv();

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL é obrigatória (defina no ambiente ou em .env.local).",
    );
  }

  const email = (process.env.ADMIN_SEED_EMAIL ?? DEFAULT_ADMIN_EMAIL)
    .trim()
    .toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD ?? DEFAULT_ADMIN_PASSWORD;

  if (password.length < 8) {
    throw new Error("ADMIN_SEED_PASSWORD deve ter pelo menos 8 caracteres.");
  }

  const client = postgres(databaseUrl, { prepare: false });
  const database = drizzle(client, { schema });

  try {
    const [existing] = await database
      .select({
        id: schema.profiles.id,
        role: schema.profiles.role,
        status: schema.profiles.status,
        passwordHash: schema.profiles.passwordHash,
      })
      .from(schema.profiles)
      .where(sql`lower(${schema.profiles.email}) = ${email}`)
      .limit(1);

    if (existing) {
      if (
        existing.role === "ADMIN" &&
        existing.status === "ATIVO" &&
        existing.passwordHash
      ) {
        console.log(`ADMIN já existe (${email}); seed ignorado.`);
        return;
      }

      const passwordHash = await hashPassword(password);
      await database
        .update(schema.profiles)
        .set({ role: "ADMIN", status: "ATIVO", passwordHash })
        .where(eq(schema.profiles.id, existing.id));
      console.log(`ADMIN ${email} promovido/ativado com senha local.`);
      return;
    }

    const passwordHash = await hashPassword(password);
    await database.insert(schema.profiles).values({
      id: randomUUID(),
      name: "Administrador",
      email,
      passwordHash,
      role: "ADMIN",
      status: "ATIVO",
    });

    console.log(`ADMIN criado: ${email}`);
    console.log(
      `Senha inicial: ${process.env.ADMIN_SEED_PASSWORD ? "(definida por ADMIN_SEED_PASSWORD)" : DEFAULT_ADMIN_PASSWORD}`,
    );
  } finally {
    await client.end();
  }
}

seed().catch((error) => {
  console.error("Falha ao executar o seed:", error);
  process.exitCode = 1;
});
