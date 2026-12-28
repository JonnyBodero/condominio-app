import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { getEnv } from "@/lib/env";
import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  postgresClient?: ReturnType<typeof postgres>;
  db?: Database;
};

function getQueryClient() {
  if (!globalForDb.postgresClient) {
    // `prepare: false` evita problemas de prepared statements em poolers do Supabase.
    globalForDb.postgresClient = postgres(getEnv().DATABASE_URL, {
      prepare: false,
    });
  }

  return globalForDb.postgresClient;
}

export function getDb(): Database {
  if (!globalForDb.db) {
    globalForDb.db = drizzle(getQueryClient(), { schema });
  }

  return globalForDb.db;
}

/**
 * Acesso preguiçoso ao banco: a conexão só é criada no primeiro uso, evitando
 * exigir DATABASE_URL durante o build/prerender.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, property) {
    const database = getDb();
    const value = Reflect.get(database, property);
    return typeof value === "function" ? value.bind(database) : value;
  },
});
