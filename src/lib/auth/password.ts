import "server-only";
import { scrypt, timingSafeEqual, createHash, type ScryptOptions } from "node:crypto";

// Hash format (no "$" so Next's .env variable expansion can't mangle it):
//   scrypt:<N>:<r>:<p>:<saltBase64url>:<hashBase64url>
// Generate with: npm run auth:setup

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

type ParsedHash = { N: number; r: number; p: number; salt: Buffer; hash: Buffer };

export function parsePasswordHash(value: string): ParsedHash | null {
  const parts = value.split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  const salt = Buffer.from(parts[4], "base64url");
  const hash = Buffer.from(parts[5], "base64url");
  const valid =
    Number.isInteger(N) && N >= 16384 && (N & (N - 1)) === 0 &&
    Number.isInteger(r) && r >= 8 && Number.isInteger(p) && p >= 1 &&
    salt.length >= 16 && hash.length >= 32;
  return valid ? { N, r, p, salt, hash } : null;
}

export async function verifyPassword(
  password: string,
  parsed: ParsedHash,
): Promise<boolean> {
  const derived = await scryptAsync(password, parsed.salt, parsed.hash.length, {
    N: parsed.N,
    r: parsed.r,
    p: parsed.p,
    maxmem: 256 * parsed.N * parsed.r,
  });
  return timingSafeEqual(derived, parsed.hash);
}

/** Constant-time string comparison (hashes first so lengths always match). */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
