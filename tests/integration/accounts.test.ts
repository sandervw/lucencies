import { env as environment, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import app from "../../src/api/index";
import {
  ORIGIN,
  PASSWORD,
  capturedMail,
  freshEmail,
  freshIp,
  postAuth,
  sessionCookieFrom,
  sessionEmail,
  signIn,
  signUp,
  verifiedWriter,
  verifyEmail,
} from "./auth-requests";

const clockMinute = (): number => Math.floor(Date.now() / 60_000);

// The limiter counts by clock minute; a run crossing one starts over.
const elevenWrongSignIns = async (): Promise<number[]> => {
  const startMinute = clockMinute();
  const email = freshEmail("limited");
  const clientIp = freshIp();
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 11; attempt += 1) {
    statuses.push((await signIn(email, "not the password", clientIp)).status);
  }
  return clockMinute() === startMinute ? statuses : elevenWrongSignIns();
};

describe("sign-up", () => {
  it("ignores plan and Stripe fields", async () => {
    const email = freshEmail("plan");
    const fields = { plan: "paid", stripeCustomerId: "cus_forged", subscriptionStatus: "active" };

    const response = await signUp(email, freshIp(), fields);

    expect(response.status).toBe(200);
    const row = await environment.DATABASE.prepare(
      "select plan, stripe_customer_id, subscription_status from user where email = ?",
    )
      .bind(email)
      .first();
    expect(row).toEqual({ plan: "free", stripe_customer_id: null, subscription_status: null });
  });

  it("mails a verification link to the local outbox", async () => {
    const email = freshEmail("mail");

    await signUp(email, freshIp());

    const [mail] = await capturedMail(email);
    expect(mail?.subject).toContain("Verify");
    expect(mail?.text).toContain("/api/auth/verify-email?token=");
  });

  it("names the bad field", async () => {
    const response = await postAuth("sign-up/email", { password: PASSWORD, name: "No Email" }, freshIp());

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_request" } });
  });

  it("refuses without a bot check token", async () => {
    const request = new Request(`${ORIGIN}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": freshIp() },
      body: JSON.stringify({ email: freshEmail("bot"), password: PASSWORD, name: "Bot" }),
    });

    const response = await exports.default.fetch(request);

    expect(response.status).toBe(403);
  });
});

describe("sessions", () => {
  it("start only after the email is verified", async () => {
    const email = freshEmail("unverified");
    await signUp(email, freshIp());

    const before = await signIn(email, PASSWORD, freshIp());
    await verifyEmail(email);
    const after = await signIn(email, PASSWORD, freshIp());

    expect(before.status).toBe(403);
    expect(before.headers.getSetCookie()).toEqual([]);
    expect(await sessionEmail(sessionCookieFrom(after))).toBe(email);
  });

  it("end at sign-out", async () => {
    const writer = await verifiedWriter("sign-out");
    const headers = { "content-type": "application/json", origin: ORIGIN, cookie: writer.cookie };

    await exports.default.fetch(new Request(`${ORIGIN}/api/auth/sign-out`, { method: "POST", headers, body: "{}" }));

    expect(await sessionEmail(writer.cookie)).toBeUndefined();
  });

  it("answer a wrong password and an unknown email alike (UC-07)", async () => {
    const writer = await verifiedWriter("wrong-password");

    const wrongPassword = await signIn(writer.email, "not the password", freshIp());
    const unknownEmail = await signIn(freshEmail("nobody"), PASSWORD, freshIp());

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(await wrongPassword.json()).toEqual(await unknownEmail.json());
  });

  it("refuse the eleventh attempt from one address within a minute (UC-11)", async () => {
    const statuses = await elevenWrongSignIns();

    expect(statuses.slice(0, 10)).toEqual(Array.from({ length: 10 }, () => 401));
    expect(statuses[10]).toBe(429);
  });
});

describe("production", () => {
  it("answers 404 on any host but its own", async () => {
    const response = await app.request("https://old-version-lucencies.example.workers.dev/api/health", {}, environment);

    expect(response.status).toBe(404);
  });
});
