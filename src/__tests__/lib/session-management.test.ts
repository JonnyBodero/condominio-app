import { createHash } from "node:crypto";
import { cookies } from "next/headers";

import { getDb } from "@/db";
import {
  deleteSessionsByUserId,
  getSessionState,
  hashSessionToken,
  invalidateCurrentSession,
} from "@/lib/session";
import { createUserSession } from "@/lib/session-create";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/session-cookie";

jest.mock("next/cache", () => ({
  cacheLife: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  redirect: jest.fn(),
}));

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
}));

jest.mock("next/server", () => ({
  connection: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/db", () => ({
  getDb: jest.fn(),
}));

const mockedCookies = jest.mocked(cookies);
const mockedGetDb = jest.mocked(getDb);

const USER_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f1a2b3c4d";

type CookieStore = {
  get: jest.Mock;
  set: jest.Mock;
  delete: jest.Mock;
};

function setupCookieStore(token?: string): CookieStore {
  const store: CookieStore = {
    get: jest.fn((name: string) =>
      name === SESSION_COOKIE_NAME && token
        ? { name, value: token }
        : undefined,
    ),
    set: jest.fn(),
    delete: jest.fn(),
  };

  mockedCookies.mockResolvedValue(
    store as unknown as Awaited<ReturnType<typeof cookies>>,
  );
  return store;
}

function collectSqlParams(chunks: unknown[]): unknown[] {
  const values: unknown[] = [];

  for (const chunk of chunks) {
    if (chunk && typeof chunk === "object" && "queryChunks" in chunk) {
      values.push(
        ...collectSqlParams((chunk as { queryChunks: unknown[] }).queryChunks),
      );
    } else if (chunk && typeof chunk === "object" && "value" in chunk) {
      values.push((chunk as { value: unknown }).value);
    }
  }

  return values;
}

function createDbMock(selectResult: Record<string, unknown>[] = []) {
  const insertValues = jest.fn().mockResolvedValue(undefined);
  const deleteWhere = jest.fn().mockResolvedValue(undefined);
  const limit = jest.fn().mockResolvedValue(selectResult);
  const where = jest.fn((...args: unknown[]) => {
    void args;
    return { limit };
  });
  const chain: Record<string, unknown> = {
    where,
    limit,
  };
  chain.from = jest.fn(() => chain);
  chain.innerJoin = jest.fn(() => chain);

  const db = {
    insert: jest.fn(() => ({ values: insertValues })),
    delete: jest.fn(() => ({ where: deleteWhere })),
    select: jest.fn(() => chain),
  };

  mockedGetDb.mockReturnValue(db as unknown as ReturnType<typeof getDb>);
  return { db, insertValues, deleteWhere, where };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("hashSessionToken", () => {
  it("retorna o SHA-256 hexadecimal do token, sem expor o token em claro", () => {
    const token = "token-aleatorio-de-sessao";

    expect(hashSessionToken(token)).toBe(
      createHash("sha256").update(token).digest("hex"),
    );
    expect(hashSessionToken(token)).not.toContain(token);
  });
});

describe("createUserSession", () => {
  it("grava o hash da sessão no Postgres e define cookie HttpOnly/SameSite=Lax", async () => {
    const store = setupCookieStore();
    const { db, insertValues } = createDbMock();

    await createUserSession(USER_ID);

    expect(db.insert).toHaveBeenCalledTimes(1);

    const inserted = insertValues.mock.calls[0][0] as {
      tokenHash: string;
      userId: string;
      expiresAt: Date;
    };
    const cookieCall = store.set.mock.calls[0] as [
      string,
      string,
      Record<string, unknown>,
    ];
    const [cookieName, token, options] = cookieCall;

    expect(cookieName).toBe(SESSION_COOKIE_NAME);
    expect(inserted.tokenHash).toBe(hashSessionToken(token));
    expect(inserted.userId).toBe(USER_ID);
    expect(inserted.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  });
});

describe("validação de sessão no Postgres", () => {
  it("consulta sessions por token_hash e expiração, retornando o perfil ativo", async () => {
    const token = "token-valido";
    setupCookieStore(token);
    const { where } = createDbMock([
      {
        id: USER_ID,
        name: "Ana Silva",
        email: "ana@example.com",
        role: "MORADOR",
        status: "ATIVO",
      },
    ]);

    await expect(getSessionState()).resolves.toEqual({
      status: "authenticated",
      user: {
        id: USER_ID,
        name: "Ana Silva",
        email: "ana@example.com",
        role: "MORADOR",
      },
    });
    expect(where).toHaveBeenCalledTimes(1);
    const condition = where.mock.calls[0][0] as { queryChunks: unknown[] };
    expect(collectSqlParams(condition.queryChunks)).toContain(
      hashSessionToken(token),
    );
  });

  it("retorna unauthenticated quando a sessão expirou", async () => {
    setupCookieStore("token-expirado");
    createDbMock([]);

    await expect(getSessionState()).resolves.toEqual({
      status: "unauthenticated",
    });
  });
});

describe("invalidateCurrentSession / deleteSessionsByUserId", () => {
  it("remove a sessão pelo hash do token e limpa o cookie", async () => {
    const token = "token-para-sair";
    const store = setupCookieStore(token);
    const { db, deleteWhere } = createDbMock();

    await invalidateCurrentSession();

    expect(db.delete).toHaveBeenCalledTimes(1);
    expect(deleteWhere).toHaveBeenCalledTimes(1);
    const condition = deleteWhere.mock.calls[0][0] as {
      queryChunks: unknown[];
    };
    expect(collectSqlParams(condition.queryChunks)).toContain(
      hashSessionToken(token),
    );
    expect(store.set).toHaveBeenCalledWith(SESSION_COOKIE_NAME, "", {
      maxAge: 0,
      path: "/",
    });
  });

  it("limpa o cookie mesmo sem sessão ativa", async () => {
    const store = setupCookieStore();
    const { db } = createDbMock();

    await invalidateCurrentSession();

    expect(db.delete).not.toHaveBeenCalled();
    expect(store.set).toHaveBeenCalledWith(SESSION_COOKIE_NAME, "", {
      maxAge: 0,
      path: "/",
    });
  });

  it("revoga todas as sessões de um usuário", async () => {
    setupCookieStore();
    const { db, deleteWhere } = createDbMock();

    await deleteSessionsByUserId(USER_ID);

    expect(db.delete).toHaveBeenCalledTimes(1);
    expect(deleteWhere).toHaveBeenCalledTimes(1);
  });
});
