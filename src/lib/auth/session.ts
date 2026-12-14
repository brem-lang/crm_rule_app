import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, signSession, verifySession, type SessionPayload } from "./token";

const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const DEFAULT_MAX_AGE = 60 * 60 * 12; // 12 hours (browser-session cookie)

export async function createSession(username: string, remember: boolean) {
  const maxAge = remember ? REMEMBER_MAX_AGE : DEFAULT_MAX_AGE;
  const token = await signSession({ username }, maxAge);
  if (!token) return false;

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // Without "remember", omit maxAge so the cookie ends with the browser
    // session; the token itself still expires after 12 hours.
    ...(remember ? { maxAge } : {}),
  });
  return true;
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Data Access Layer check: use in every protected page, action and route. */
export async function requireUser(): Promise<SessionPayload> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session) redirect("/login");
  return session;
}
