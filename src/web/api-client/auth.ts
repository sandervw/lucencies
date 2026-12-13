// Better Auth calls under /api/auth, and who is signed in.

import { useEffect, useState } from "react";
import * as validation from "zod";

import { apiRequest, ignoreBody } from "./request";

const socialBody = validation.object({ url: validation.string() });
const signInOptionsBody = validation.object({ google: validation.boolean() });
const sessionUser = validation.object({ email: validation.string(), name: validation.string() });
const sessionBody = validation.object({ user: sessionUser }).nullable();

// Where verification links land.
const VERIFIED_PATH = "/email-verified";
// Where reset links land, carrying ?token= or ?error=.
const RESET_PATH = "/reset-password";

/** The viewer: loading, a Visitor, a Writer, or unknown after failure. */
export type Session =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "visitor" }>
  | Readonly<{ status: "failed" }>
  | Readonly<{ status: "signed-in"; email: string; penName: string }>;

/** Email and password, and the bot check's token. */
export interface Credentials {
  readonly email: string;
  readonly password: string;
  readonly turnstileToken: string;
}

async function loadSession(): Promise<Session> {
  const session = await apiRequest("/api/auth/get-session", (body) => sessionBody.parse(body));
  if (session === null) {
    return { status: "visitor" };
  }
  // Better Auth's name is the Pen name.
  return { status: "signed-in", email: session.user.email, penName: session.user.name };
}

/** The viewer's session, loaded once per page. */
export const useSession = (): Session => {
  const [session, setSession] = useState<Session>({ status: "loading" });
  useEffect(() => {
    loadSession().then(setSession, (error: unknown) => {
      console.error("Couldn't load the session", error);
      setSession({ status: "failed" });
    });
  }, []);
  return session;
};

/** Create an account; Better Auth mails the verification link. */
export async function signUp(credentials: Credentials): Promise<void> {
  const { email, password, turnstileToken } = credentials;
  const body = { email, password, name: "", callbackURL: VERIFIED_PATH };
  await apiRequest("/api/auth/sign-up/email", ignoreBody, { method: "POST", body, turnstileToken });
}

/** Log in with email and password; sets the session cookie. */
export async function logIn(credentials: Credentials): Promise<void> {
  const { email, password, turnstileToken } = credentials;
  const body = { email, password, callbackURL: VERIFIED_PATH };
  await apiRequest("/api/auth/sign-in/email", ignoreBody, { method: "POST", body, turnstileToken });
}

/** Whether this deploy offers Google sign-in; false until it answers. */
export const useGoogleSignIn = (): boolean => {
  const [isOffered, setOffered] = useState(false);
  useEffect(() => {
    apiRequest("/api/sign-in-options", (raw) => signInOptionsBody.parse(raw)).then(
      (options) => setOffered(options.google),
      (error: unknown) => console.error("Couldn't load the sign-in options", error),
    );
  }, []);
  return isOffered;
};

/** Start Google sign-in and send the browser to Google. */
export async function continueWithGoogle(callbackPath: string): Promise<void> {
  // A refused link, like an unverified password account, lands on log in.
  const body = { provider: "google", callbackURL: callbackPath, errorCallbackURL: "/login" };
  const answer = await apiRequest("/api/auth/sign-in/social", (raw) => socialBody.parse(raw), { method: "POST", body });
  window.location.assign(answer.url);
}

/** End the session. */
export async function logOut(): Promise<void> {
  await apiRequest("/api/auth/sign-out", ignoreBody, { method: "POST", body: {} });
}

/** Mail a reset link if the address has an account. */
export async function requestPasswordReset(email: string, turnstileToken: string): Promise<void> {
  const body = { email, redirectTo: RESET_PATH };
  await apiRequest("/api/auth/request-password-reset", ignoreBody, { method: "POST", body, turnstileToken });
}

/** Set a new password with the token from the reset link. */
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await apiRequest("/api/auth/reset-password", ignoreBody, { method: "POST", body: { token, newPassword } });
}

/** Mail the verification link again. */
export async function resendVerification(email: string, turnstileToken: string): Promise<void> {
  const body = { email, callbackURL: VERIFIED_PATH };
  await apiRequest("/api/auth/send-verification-email", ignoreBody, { method: "POST", body, turnstileToken });
}
