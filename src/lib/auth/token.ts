// Session token signing/verification. Shared by proxy.ts and server code;
// never import from client components.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "mra_session";
const ISSUER = "megatron-rule-app";
const MIN_SECRET_LENGTH = 32;

export type SessionPayload = { username: string };

function getKey(): Uint8Array | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    console.error(
      `[auth] AUTH_SECRET is missing or shorter than ${MIN_SECRET_LENGTH} characters.`,
    );
    return null;
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(
  payload: SessionPayload,
  maxAgeSeconds: number,
): Promise<string | null> {
  const key = getKey();
  if (!key) return null;
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.username)
    .setIssuer(ISSUER)
    .setAudience(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(key);
}

export async function verifySession(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const key = getKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: ISSUER,
    });
    return typeof payload.sub === "string" ? { username: payload.sub } : null;
  } catch {
    return null; // expired, tampered, or signed with a rotated secret
  }
}
