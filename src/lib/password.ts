import "server-only";
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const FORMAT = "scrypt";
const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const COST = { N: 16384, r: 8, p: 1 };

function deriveKey(
  password: string,
  salt: string,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}

function generateSalt(): Promise<string> {
  return new Promise((resolve, reject) => {
    // Forma assíncrona: evita `randomBytes` síncrono em work units de prerender.
    randomBytes(SALT_BYTES, (error, buffer) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(buffer.toString("hex"));
    });
  });
}

/**
 * Gera um hash de senha com scrypt no formato:
 * `scrypt$N$r$p$saltHex$derivedHex`.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await generateSalt();
  const derived = await deriveKey(password, salt, KEY_LENGTH, COST);

  return `${FORMAT}$${COST.N}$${COST.r}$${COST.p}$${salt}$${derived.toString("hex")}`;
}

/**
 * Verifica uma senha em tempo constante contra um hash armazenado.
 * Retorna `false` para hashes ausentes ou malformados (ex.: convite pendente).
 */
export async function verifyPassword(
  password: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  if (!storedHash) {
    return false;
  }

  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== FORMAT) {
    return false;
  }

  const [, nValue, rValue, pValue, salt, expectedHex] = parts;
  const N = Number(nValue);
  const r = Number(rValue);
  const p = Number(pValue);

  if (
    !Number.isInteger(N) ||
    N < 1024 ||
    N > 1_048_576 ||
    !Number.isInteger(r) ||
    r < 1 ||
    r > 32 ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > 16 ||
    !salt ||
    !/^[0-9a-f]+$/i.test(expectedHex)
  ) {
    return false;
  }

  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== KEY_LENGTH) {
    return false;
  }

  const derived = await deriveKey(password, salt, expected.length, { N, r, p });

  return derived.length === expected.length && timingSafeEqual(derived, expected);
}
