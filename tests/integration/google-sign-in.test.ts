import { createExecutionContext } from "cloudflare:test";
import { env as environment, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";

import app from "../../src/api/index";
import { WRITER_LANDING_PATH } from "../../src/core/site/index";
import {
  ORIGIN,
  PASSWORD,
  capturedMail,
  freshEmail,
  freshIp,
  sessionCookieFrom,
  sessionEmail,
  signIn,
  signUp,
  verifyEmail,
} from "./auth-requests";

const googleKeys = { GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "GOCSPX-test" };
const withGoogle = { ...environment, ...googleKeys };
// Captured before any spy, so repeated installs never chain.
const realFetch = globalThis.fetch;

type GoogleProfile = Readonly<{ email: string; emailVerified: boolean }>;

afterEach(() => {
  vi.restoreAllMocks();
});

function googleFetch(request: Request): Promise<Response> {
  return Promise.resolve(app.fetch(request, withGoogle, createExecutionContext()));
}

function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

// The code flow reads the ID token unverified; no signature needed.
function stubGoogleToken(profile: GoogleProfile): void {
  const claims = { sub: crypto.randomUUID(), email: profile.email, email_verified: profile.emailVerified, name: "Test" };
  const idToken = `${base64Url({ alg: "RS256", typ: "JWT" })}.${base64Url(claims)}.signature`;
  vi.spyOn(globalThis, "fetch").mockImplementation((input, options) => {
    const request = new Request(input, options);
    if (request.url !== "https://oauth2.googleapis.com/token") {
      return realFetch(request);
    }
    const body = { access_token: "ya29.test", id_token: idToken, expires_in: 3600, token_type: "Bearer" };
    return Promise.resolve(Response.json(body));
  });
}

function cookiePairs(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((header) => header.split(";")[0] ?? "")
    .join("; ");
}

function socialRequest(): Request {
  const body = JSON.stringify({ provider: "google", callbackURL: WRITER_LANDING_PATH, errorCallbackURL: "/login" });
  const headers = { "content-type": "application/json", origin: ORIGIN };
  return new Request(`${ORIGIN}/api/auth/sign-in/social`, { method: "POST", headers, body });
}

async function startGoogle(): Promise<Readonly<{ authorizeUrl: URL; cookie: string }>> {
  const response = await googleFetch(socialRequest());
  expect(response.status).toBe(200);
  const answer = (await response.json()) as { url: string };
  return { authorizeUrl: new URL(answer.url), cookie: cookiePairs(response) };
}

async function finishGoogle(profile: GoogleProfile): Promise<Response> {
  const { authorizeUrl, cookie } = await startGoogle();
  stubGoogleToken(profile);
  const state = authorizeUrl.searchParams.get("state") ?? "";
  const callback = `${ORIGIN}/api/auth/callback/google?code=test-code&state=${encodeURIComponent(state)}`;
  return googleFetch(new Request(callback, { headers: { cookie }, redirect: "manual" }));
}

async function providersOf(email: string): Promise<string[]> {
  const query = "select account.provider_id from account join user on user.id = account.user_id where user.email = ?";
  const found = await environment.DATABASE.prepare(query).bind(email).all<{ provider_id: string }>();
  return found.results.map((row) => row.provider_id).sort();
}

describe("GET /api/sign-in-options", () => {
  it("offers Google only with both keys and off previews (UC-12)", async () => {
    const url = `${ORIGIN}/api/sign-in-options`;
    const answer = async (bindings: object) => (await app.request(url, {}, { ...environment, ...bindings })).json();

    expect(await answer({})).toEqual({ google: false });
    expect(await answer({ GOOGLE_CLIENT_ID: googleKeys.GOOGLE_CLIENT_ID })).toEqual({ google: false });
    expect(await answer(googleKeys)).toEqual({ google: true });
    expect(await answer({ ...googleKeys, APP_ENVIRONMENT: "preview" })).toEqual({ google: false });
  });
});

describe("Continue with Google", () => {
  it("is refused when the keys are missing", async () => {
    const response = await exports.default.fetch(socialRequest());

    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("creates a verified account on first use and signs in (UC-10)", async () => {
    const email = freshEmail("google-new");

    const response = await finishGoogle({ email, emailVerified: true });

    expect(response.headers.get("location")).toBe(WRITER_LANDING_PATH);
    expect(await sessionEmail(sessionCookieFrom(response))).toBe(email);
    const row = await environment.DATABASE.prepare("select email_verified from user where email = ?").bind(email).first();
    expect(row).toEqual({ email_verified: 1 });
  });

  it("links a verified password account, revokes old sessions, and emails (UC-10)", async () => {
    const email = freshEmail("google-link");
    await signUp(email, freshIp());
    await verifyEmail(email);
    const oldCookie = sessionCookieFrom(await signIn(email, PASSWORD, freshIp()));

    const response = await finishGoogle({ email, emailVerified: true });

    expect(await sessionEmail(sessionCookieFrom(response))).toBe(email);
    expect(await sessionEmail(oldCookie)).toBeUndefined();
    expect(await providersOf(email)).toEqual(["credential", "google"]);
    const subjects = (await capturedMail(email)).map((mail) => mail.subject);
    expect(subjects).toContain("Google sign-in added to your Lucencies account");
  });

  it("does not link an unverified password account", async () => {
    const email = freshEmail("google-unverified");
    await signUp(email, freshIp());

    const response = await finishGoogle({ email, emailVerified: true });

    expect(response.headers.get("location")).toMatch(/^\/login\?error=/);
    expect(await providersOf(email)).toEqual(["credential"]);
  });

  it("does not link when Google has not verified the email", async () => {
    const email = freshEmail("google-unverified-claim");
    await signUp(email, freshIp());
    await verifyEmail(email);

    const response = await finishGoogle({ email, emailVerified: false });

    expect(response.headers.get("location")).toMatch(/^\/login\?error=/);
    expect(await providersOf(email)).toEqual(["credential"]);
  });
});
