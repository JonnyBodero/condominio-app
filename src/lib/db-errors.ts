import "server-only";

type PostgresErrorLike = {
  code?: unknown;
  cause?: unknown;
};

function hasErrorCode(error: unknown, expectedCode: string): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as PostgresErrorLike;

  if (candidate.code === expectedCode) {
    return true;
  }

  if (candidate.cause) {
    return hasErrorCode(candidate.cause, expectedCode);
  }

  return false;
}

/** Violação de unicidade (PostgreSQL 23505). */
export function isUniqueViolation(error: unknown): boolean {
  return hasErrorCode(error, "23505");
}

/** Violação de chave estrangeira (PostgreSQL 23503). */
export function isForeignKeyViolation(error: unknown): boolean {
  return hasErrorCode(error, "23503");
}
