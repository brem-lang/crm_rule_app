"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthConfig } from "@/lib/auth/config";
import { safeEqual, verifyPassword } from "@/lib/auth/password";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/auth/rate-limit";
import { createSession, deleteSession } from "@/lib/auth/session";
import { getClientIp } from "@/lib/client-ip";

export type SignInState = {
  error?: string;
  identifier?: string;
};

const MAX_IDENTIFIER_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 1024;
const INVALID = "Incorrect email/username or password.";

export async function signIn(
  _prevState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember") === "on";

  if (!identifier || !password) {
    return { error: "Enter your email or username and password.", identifier };
  }
  if (
    identifier.length > MAX_IDENTIFIER_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return { error: INVALID, identifier };
  }

  const ip = getClientIp(await headers());
  if (isRateLimited(ip)) {
    return {
      error: "Too many failed attempts. Please wait a few minutes and try again.",
      identifier,
    };
  }

  const config = getAuthConfig();
  if (!config) {
    return { error: "Sign-in is temporarily unavailable.", identifier };
  }

  // Always run the (slow) password check so a wrong username takes the same
  // time as a wrong password and doesn't reveal which one was wrong.
  const usernameOk = safeEqual(identifier.toLowerCase(), config.username);
  const passwordOk = await verifyPassword(password, config.passwordHash);

  if (!usernameOk || !passwordOk) {
    recordFailure(ip);
    return { error: INVALID, identifier };
  }

  clearFailures(ip);
  const created = await createSession(config.username, remember);
  if (!created) {
    return { error: "Sign-in is temporarily unavailable.", identifier };
  }
  redirect("/dashboard");
}

export async function signOut() {
  await deleteSession();
  redirect("/login");
}
