// Requests a browser would send, signed in or out, for integration tests.

import { exports } from "cloudflare:workers";

import { CLIENT_ADDRESS_HEADER } from "../../src/api/guards/client-address";
import { BOT_CHECK_HEADER } from "../../src/core/accounts/index";

/** The origin every test request names. */
export const ORIGIN = "http://localhost";
// Cloudflare's dummy token, accepted by the always-pass test secret.
const TURNSTILE_TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
/** The password every test Writer signs up with. */
export const PASSWORD = "correct horse battery staple";

/** A random documentation IPv6 address, so rate limits never leak. */
export function freshIp(): string {
  const [first, second] = crypto.randomUUID().split("-");
  return `2001:db8::${first?.slice(0, 4)}:${second}`;
}

/** A fresh email address for one test. */
export function freshEmail(label: string): string {
  return `${label}-${crypto.randomUUID()}@example.test`;
}

/** POST JSON to an auth path with a passing Turnstile token. */
export function postAuth(path: string, body: object, clientIp: string): Promise<Response> {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
        [CLIENT_ADDRESS_HEADER]: clientIp,
        [BOT_CHECK_HEADER]: TURNSTILE_TEST_TOKEN,
      },
      body: JSON.stringify(body),
    }),
  );
}

/** Sign up with the shared test password. */
export function signUp(email: string, clientIp: string, extraFields: object = {}): Promise<Response> {
  return postAuth("sign-up/email", { email, password: PASSWORD, name: "Test Writer", ...extraFields }, clientIp);
}

/** Sign in with the given password. */
export function signIn(email: string, password: string, clientIp: string): Promise<Response> {
  return postAuth("sign-in/email", { email, password }, clientIp);
}

/** The session cookie pair a response set, ready for a Cookie header. */
export function sessionCookieFrom(response: Response): string {
  const cookie = response.headers.getSetCookie().find((header) => header.includes("session_token="));
  if (!cookie) {
    throw new Error(`No session cookie in a ${response.status} response`);
  }
  return cookie.split(";")[0] ?? "";
}

/** Mail the local outbox captured for one address. */
export async function capturedMail(address: string): Promise<{ subject: string; text: string }[]> {
  const response = await exports.default.fetch(`${ORIGIN}/api/local-mail?to=${encodeURIComponent(address)}`);
  const body = (await response.json()) as { mail: { subject: string; text: string }[] };
  return body.mail;
}

/** Open the emailed verification link, as the inbox owner would. */
export async function verifyEmail(address: string): Promise<Response> {
  const [mail] = await capturedMail(address);
  const link = mail?.text.match(/https?:\/\/\S+/)?.[0];
  if (!link) {
    throw new Error(`No verification link mailed to ${address}`);
  }
  return exports.default.fetch(new Request(link, { redirect: "manual" }));
}

/** A new verified Writer's email and session cookie. */
export async function verifiedWriter(label: string): Promise<Readonly<{ email: string; cookie: string }>> {
  const email = freshEmail(label);
  await signUp(email, freshIp());
  await verifyEmail(email);
  const response = await signIn(email, PASSWORD, freshIp());
  return { email, cookie: sessionCookieFrom(response) };
}

/** What a signed-in request carries besides its cookie. */
export type Sent = Readonly<{ body?: object; headers?: Readonly<Record<string, string>> }>;

/** Call the API as the cookie's Writer, with extra headers. */
export function sendWith(method: string, path: string, cookie: string, sent: Sent): Promise<Response> {
  const headers = { "content-type": "application/json", origin: ORIGIN, cookie, ...sent.headers };
  const body = sent.body === undefined ? undefined : JSON.stringify(sent.body);
  return exports.default.fetch(new Request(`${ORIGIN}${path}`, { method, headers, body }));
}

/** Call the API as the cookie's Writer. */
export function send(method: string, path: string, cookie: string, body?: object): Promise<Response> {
  return sendWith(method, path, cookie, { body });
}

/** The signed-in email a cookie proves, or undefined. */
export async function sessionEmail(cookie: string): Promise<string | undefined> {
  const response = await send("GET", "/api/auth/get-session", cookie);
  const body = (await response.json()) as { user: { email: string } } | null;
  return body?.user.email;
}
