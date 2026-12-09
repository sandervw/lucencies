// Signed-in requests and Stripe fakes for the billing and account tests.

import { env as environment } from "cloudflare:workers";

import { SUBSCRIPTION_METADATA_KEYS } from "../../src/api/stripe-client";
import { ORIGIN, send, verifiedWriter } from "./auth-requests";
import { fakeStripe, installStripeStub, type FakeSubscription } from "./stripe-stub";

/** A signed-in Writer's id, email, and session cookie. */
export type TestWriter = Readonly<{ id: string; email: string; cookie: string }>;

/** Install the Stripe stub and clear what earlier tests recorded. */
export function resetStripe(): void {
  installStripeStub();
  fakeStripe.failCancel = false;
  fakeStripe.checkoutForms.length = 0;
  fakeStripe.checkoutIdempotencyKeys.length = 0;
}

/** Sign up, verify, and sign in a fresh Writer. */
export async function testWriter(label: string): Promise<TestWriter> {
  const { email, cookie } = await verifiedWriter(label);
  const row = await environment.DATABASE.prepare("select id from user where email = ?")
    .bind(email)
    .first<{ id: string }>();
  if (!row) {
    throw new Error(`No user row for ${email}`);
  }
  return { id: row.id, email, cookie };
}

/** 3 Mar 2027, 12:00 UTC, in Stripe's epoch seconds. */
export const PERIOD_END_SECONDS = Date.UTC(2027, 2, 3, 12) / 1000;

/** A monthly Stripe Subscription for the Writer. */
export function fakeSubscription(subscriptionId: string, writerId: string, status: string): FakeSubscription {
  const item = { current_period_end: PERIOD_END_SECONDS, price: { recurring: { interval: "month" } } };
  return {
    id: subscriptionId,
    object: "subscription",
    status,
    customer: `cus_${subscriptionId}`,
    metadata: { [SUBSCRIPTION_METADATA_KEYS.writerId]: writerId, [SUBSCRIPTION_METADATA_KEYS.origin]: ORIGIN },
    cancel_at: null,
    cancel_at_period_end: false,
    items: { object: "list", data: [item] },
  };
}

/** Store an active paid Subscription for the Writer. */
export async function makePaid(writer: TestWriter, subscriptionId: string): Promise<void> {
  fakeStripe.subscriptions.set(subscriptionId, fakeSubscription(subscriptionId, writer.id, "active"));
  await environment.DATABASE.prepare(
    "update user set plan = 'paid', stripe_customer_id = ?, stripe_subscription_id = ?, subscription_status = 'active' where id = ?",
  )
    .bind(`cus_${subscriptionId}`, subscriptionId, writer.id)
    .run();
}

/** A unique Stripe-style id with the prefix. */
export function freshId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "")}`;
}

/** The stored Plan and Subscription status of a Writer. */
export async function planOf(writerId: string): Promise<unknown> {
  return environment.DATABASE.prepare("select plan, subscription_status from user where id = ?")
    .bind(writerId)
    .first();
}

/** GET /api/me as the Writer. */
export async function meOf(writer: TestWriter): Promise<unknown> {
  return (await send("GET", "/api/me", writer.cookie)).json();
}
