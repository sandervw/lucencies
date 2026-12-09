// A fake Stripe API behind fetch, plus signed webhook deliveries.

import { env as environment, exports } from "cloudflare:workers";
import { Stripe } from "stripe";
import { vi } from "vitest";

import { ORIGIN } from "./auth-requests";

/** Where the fake Checkout Session sends the Writer. */
export const CHECKOUT_URL = "https://checkout.stripe.com/c/pay/cs_test_stub";
/** Where the fake billing portal session sends the Writer. */
export const PORTAL_URL = "https://billing.stripe.com/p/session/stub";
// Captured before any spy, so repeated installs never chain.
const realFetch = globalThis.fetch;

/** A Subscription as the fake Stripe stores it. */
export type FakeSubscription = {
  id: string;
  object: "subscription";
  status: string;
  customer: string;
  metadata: Record<string, string>;
  cancel_at: number | null;
  cancel_at_period_end: boolean;
  items: { object: "list"; data: { current_period_end: number; price: { recurring: { interval: string } } }[] };
};

/** The fake Stripe's state, which tests read and change. */
export const fakeStripe = {
  subscriptions: new Map<string, FakeSubscription>(),
  checkoutForms: [] as URLSearchParams[],
  checkoutIdempotencyKeys: [] as (string | null)[],
  failCancel: false,
};

function stripeResponse(body: object, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function stripeError(message: string, status: number): Response {
  return stripeResponse({ error: { type: "invalid_request_error", message } }, status);
}

function answerSubscription(method: string, subscriptionId: string): Response {
  const subscription = fakeStripe.subscriptions.get(subscriptionId);
  if (!subscription) {
    return stripeError(`No such subscription: ${subscriptionId}`, 404);
  }
  if (method === "DELETE" && fakeStripe.failCancel) {
    return stripeError("Stubbed cancel failure", 400);
  }
  if (method === "DELETE") {
    subscription.status = "canceled";
  }
  return stripeResponse(subscription);
}

async function answerStripe(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  if (route === "GET /v1/prices") {
    const lookupKey = url.searchParams.get("lookup_keys[0]") ?? "missing";
    return stripeResponse({ object: "list", has_more: false, data: [{ id: `price_${lookupKey}`, object: "price" }] });
  }
  if (route === "POST /v1/checkout/sessions") {
    fakeStripe.checkoutForms.push(new URLSearchParams(await request.text()));
    fakeStripe.checkoutIdempotencyKeys.push(request.headers.get("idempotency-key"));
    return stripeResponse({ id: "cs_test_stub", object: "checkout.session", url: CHECKOUT_URL });
  }
  if (route === "POST /v1/billing_portal/sessions") {
    return stripeResponse({ id: "bps_test_stub", object: "billing_portal.session", url: PORTAL_URL });
  }
  const subscriptionId = url.pathname.match(/^\/v1\/subscriptions\/([^/]+)$/)?.[1];
  if (subscriptionId) {
    return answerSubscription(request.method, subscriptionId);
  }
  return stripeError(`The stub does not answer ${route}`, 404);
}

/** Route api.stripe.com to the fake; pass every other request through. */
export function installStripeStub(): void {
  vi.spyOn(globalThis, "fetch").mockImplementation((input, options) => {
    const url = input instanceof Request ? input.url : String(input);
    const isStripe = new URL(url).hostname === "api.stripe.com";
    return isStripe ? answerStripe(new Request(input, options)) : realFetch(input, options);
  });
}

/** Deliver a signed Stripe event to the webhook route. */
export async function deliverEvent(event: object, secret = environment.STRIPE_WEBHOOK_SECRET): Promise<Response> {
  const payload = JSON.stringify(event);
  const signature = await new Stripe(environment.STRIPE_SECRET_KEY).webhooks.generateTestHeaderStringAsync({
    payload,
    secret,
    cryptoProvider: Stripe.createSubtleCryptoProvider(),
  });
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/webhooks/stripe`, {
      method: "POST",
      headers: { "content-type": "application/json", "stripe-signature": signature },
      body: payload,
    }),
  );
}

/** A customer.subscription event for one Subscription. */
export function subscriptionEvent(eventId: string, type: string, subscription: FakeSubscription): object {
  return { id: eventId, object: "event", type, data: { object: subscription } };
}
