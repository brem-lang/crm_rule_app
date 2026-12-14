import "server-only";
import { parsePasswordHash } from "./password";

export type AuthConfig = {
  username: string;
  passwordHash: NonNullable<ReturnType<typeof parsePasswordHash>>;
};

/**
 * Reads credentials from the environment. Returns null (and logs which
 * variable is wrong, never its value) when configuration is missing/invalid,
 * so sign-in fails closed.
 */
export function getAuthConfig(): AuthConfig | null {
  const username = process.env.AUTH_USERNAME?.trim().toLowerCase();
  const rawHash = process.env.AUTH_PASSWORD_HASH?.trim();

  if (!username) {
    console.error("[auth] AUTH_USERNAME is not set.");
    return null;
  }
  const passwordHash = rawHash ? parsePasswordHash(rawHash) : null;
  if (!passwordHash) {
    console.error(
      "[auth] AUTH_PASSWORD_HASH is missing or malformed. Run `npm run auth:setup`.",
    );
    return null;
  }
  return { username, passwordHash };
}
