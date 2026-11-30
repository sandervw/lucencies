// POST /api/billing/checkout and /api/billing/portal: Stripe-hosted pages.

import { Hono } from "hono";

import { PRICE_LOOKUP_KEYS, checkoutSchema, mayCheckOut, type BillingInterval } from "../../core/accounts/index";
import { UNAUTHORIZED, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import { getBillingAccount, type BillingAccount } from "../stores/billing-accounts";
import { createStripe } from "../stripe-client";

const BODY_BYTE_CAP = 1024;

async function priceIdFor(environment: CloudflareBindings, interval: BillingInterval): Promise<string> {
  const lookupKey = PRICE_LOOKUP_KEYS[interval];
  const prices = await createStripe(environment).prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price) {
    throw new Error(`No active Stripe price has lookup key ${lookupKey}`);
  }
  return price.id;
}

type CheckoutRequest = Readonly<{ ownerId: string; origin: string; interval: BillingInterval; account: BillingAccount }>;

// Parallel checkouts share one idempotency key, so Stripe makes one session.
async function checkoutUrlFor(environment: CloudflareBindings, request: CheckoutRequest): Promise<string> {
  const { ownerId, origin, interval, account } = request;
  const customer = account.stripeCustomerId ? { customer: account.stripeCustomerId } : { customer_email: account.email };
  const idempotencyKey = `checkout-${ownerId}-${interval}-${account.subscriptionId ?? "none"}`;
  const checkout = await createStripe(environment).checkout.sessions.create(
    {
      mode: "subscription",
      managed_payments: { enabled: true },
      line_items: [{ price: await priceIdFor(environment, interval), quantity: 1 }],
      client_reference_id: ownerId,
      // The origin lets each environment ignore another's Subscriptions.
      subscription_data: { metadata: { userId: ownerId, origin } },
      success_url: `${origin}/account?checkout=complete`,
      cancel_url: `${origin}/pricing`,
      ...customer,
    },
    { idempotencyKey },
  );
  if (!checkout.url) {
    throw new Error(`Checkout Session ${checkout.id} has no URL`);
  }
  return checkout.url;
}

/** Routes mounted at /api/billing. */
export const billingRoutes = new Hono<AppEnvironment>()
  .use(requireWriter)
  .post("/checkout", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, checkoutSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const ownerId = context.get("writer").id;
    const account = await getBillingAccount(ownerId, context.env.DATABASE);
    if (!account) {
      return context.json(UNAUTHORIZED, 401);
    }
    if (!mayCheckOut(account)) {
      return context.json(apiError("checkout_refused", "Checkout is for a verified Writer on the free plan."), 409);
    }
    const origin = new URL(context.req.url).origin;
    const url = await checkoutUrlFor(context.env, { ownerId, origin, interval: body.value.interval, account });
    return context.json({ url });
  })
  .post("/portal", async (context) => {
    const account = await getBillingAccount(context.get("writer").id, context.env.DATABASE);
    if (!account?.stripeCustomerId) {
      return context.json(apiError("no_billing_account", "There is no billing to manage yet."), 409);
    }
    const portal = await createStripe(context.env).billingPortal.sessions.create({
      customer: account.stripeCustomerId,
      return_url: `${new URL(context.req.url).origin}/account`,
    });
    return context.json({ url: portal.url });
  });
