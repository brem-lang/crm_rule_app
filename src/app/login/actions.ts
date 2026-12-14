"use server";

export type SignInState = {
  error?: string;
  identifier?: string;
};

const MAX_IDENTIFIER_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 1024;

export async function signIn(
  _prevState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const identifier = String(formData.get("identifier") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!identifier || !password) {
    return { error: "Enter your email or username and password.", identifier };
  }
  if (
    identifier.length > MAX_IDENTIFIER_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return { error: "Email/username or password is too long.", identifier };
  }

  // TODO: verify credentials against the auth provider, create a session
  // (httpOnly, secure, sameSite cookie; longer lifetime only when
  // `remember` is set), then redirect. Never log or return the password.
  return {
    error: "Sign-in isn't connected yet. Authentication is coming soon.",
    identifier,
  };
}
