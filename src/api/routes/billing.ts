// POST /api/billing/checkout and /api/billing/portal: Stripe-hosted pages.

import { Hono } from "hono";

import { CHECKOUT_RETURN_QUERY, PRICE_LOOKUP_KEYS, checkoutSchema, mayCheckOut, type BillingInterval } from "../../core/accounts/index";
import { answerInvalid, answerUnauthorized, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import { loadWriterBilling, type WriterBilling } from "../stores/writers";
import { createStripe, subscriptionMetadataFor } from "../stripe-client";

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

type CheckoutRequest = Readonly<{ writerId: string; origin: string; interval: BillingInterval; account: WriterBilling }>;

// Parallel checkouts share one idempotency key, so Stripe makes one session.
async function checkoutUrlFor(environment: CloudflareBindings, request: CheckoutRequest): Promise<string> {
  const { writerId, origin, interval, account } = request;
  const customer = account.stripeCustomerId ? { customer: account.stripeCustomerId } : { customer_email: account.email };
  const idempotencyKey = `checkout-${writerId}-${interval}-${account.subscriptionId ?? "none"}`;
  const checkout = await createStripe(environment).checkout.sessions.create(
    {
      mode: "subscription",
      managed_payments: { enabled: true },
      line_items: [{ price: await priceIdFor(environment, interval), quantity: 1 }],
      client_reference_id: writerId,
      // The origin lets each environment ignore another's Subscriptions.
      subscription_data: { metadata: subscriptionMetadataFor(writerId, origin) },
      success_url: `${origin}/account?${CHECKOUT_RETURN_QUERY}`,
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
      return answerInvalid(context, body.reason);
    }
    const writerId = context.get("writer").id;
    const account = await loadWriterBilling(writerId, context.env.DATABASE);
    if (!account) {
      return answerUnauthorized(context);
    }
    if (!mayCheckOut(account)) {
      return context.json(apiError("checkout_refused", "Checkout is for a verified Writer on the free plan."), 409);
    }
    const origin = new URL(context.req.url).origin;
    const url = await checkoutUrlFor(context.env, { writerId, origin, interval: body.value.interval, account });
    return context.json({ url });
  })
  .post("/portal", async (context) => {
    const account = await loadWriterBilling(context.get("writer").id, context.env.DATABASE);
    if (!account?.stripeCustomerId) {
      return context.json(apiError("no_billing_account", "There is no billing to manage yet."), 409);
    }
    const portal = await createStripe(context.env).billingPortal.sessions.create({
      customer: account.stripeCustomerId,
      return_url: `${new URL(context.req.url).origin}/account`,
    });
    return context.json({ url: portal.url });
  });
