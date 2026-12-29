import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

import { getDb } from "@/db";
import { sessions } from "@/db/schema";
import { hashSessionToken } from "@/lib/session";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/session-cookie";

/**
 * Módulo exclusivo de mutação de sessão (usado apenas em Server Actions de
 * login). Permanece separado de `session.ts` para que o módulo de leitura,
 * importado por páginas prerenderizadas, não contenha `randomBytes`.
 */
export async function createUserSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  const database = getDb();

  await database.insert(sessions).values({
    tokenHash: hashSessionToken(token),
    userId,
    expiresAt,
  });

  (await cookies()).set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}
