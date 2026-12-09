// POST /api/webhooks/stripe: verify, dedupe, refetch, then set the Plan.

import { Hono } from "hono";
import type { Stripe } from "stripe";

import {
  billingPeriodFrom,
  needsCancellation,
  parseSubscriptionStatus,
  shouldApplySubscription,
  subscriptionUpdateFor,
  type BillingPeriod,
} from "../../core/accounts/index";
import { apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { capBodySize } from "../guards/request-body";
import {
  applySubscription,
  isEventProcessed,
  loadWriterBilling,
  recordEvent,
  type WebhookEventRecord,
} from "../stores/writers";
import { SUBSCRIPTION_METADATA_KEYS, createStripe, subscriptionTagOf, verifiedStripeEvent } from "../stripe-client";

// The Subscription an event concerns, or undefined when it concerns none.
function subscriptionIdOf(event: Stripe.Event): string | undefined {
  if (event.type === "checkout.session.completed") {
    const subscription = event.data.object.subscription;
    return typeof subscription === "string" ? subscription : subscription?.id;
  }
  const isSubscriptionEvent = event.type.startsWith("customer.subscription.");
  return isSubscriptionEvent ? (event.data.object as Stripe.Subscription).id : undefined;
}

function customerIdOf(subscription: Stripe.Subscription): string {
  return typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
}

// API 2026-09-30 keeps the period end on the Subscription item.
function billingPeriodOf(subscription: Stripe.Subscription): BillingPeriod {
  const [item] = subscription.items.data;
  const recurringInterval = item?.price.recurring?.interval;
  if (!item || !recurringInterval) {
    throw new Error(`Subscription ${subscription.id} has no recurring item`);
  }
  return billingPeriodFrom({
    recurringInterval,
    itemPeriodEnd: item.current_period_end,
    cancelAt: subscription.cancel_at,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  });
}

// Stripe events are small; this leaves ample room.
const BODY_BYTE_CAP = 1024 * 1024;

type Delivery = Readonly<{ subscriptionId: string; origin: string; record: WebhookEventRecord }>;

// Apply fresh Subscription state; false when it names no Writer.
async function settleSubscription(environment: CloudflareBindings, delivery: Delivery): Promise<boolean> {
  const { subscriptionId, origin, record } = delivery;
  // Fetching fresh state makes delivery order irrelevant.
  const stripe = createStripe(environment);
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  // Environments share one Stripe sandbox; act only on our own.
  const tag = subscriptionTagOf(subscription);
  const startedAt = tag.origin;
  if (startedAt !== origin) {
    console.warn(`Ignoring Subscription ${subscriptionId}: started at ${String(startedAt)}, this site is ${origin}`);
    await recordEvent(record, environment.DATABASE);
    return true;
  }
  const { writerId } = tag;
  if (!writerId) {
    return false;
  }
  const account = await loadWriterBilling(writerId, environment.DATABASE);
  const status = parseSubscriptionStatus(subscription.status);
  const incoming = { subscriptionId, status };
  // A deleted Writer's Subscription must stop billing; a failed cancel retries.
  if (!account && needsCancellation(incoming)) {
    await stripe.subscriptions.cancel(subscriptionId);
  }
  if (!account || !shouldApplySubscription(account, incoming)) {
    await recordEvent(record, environment.DATABASE);
    return true;
  }
  const update = subscriptionUpdateFor({
    stripeCustomerId: customerIdOf(subscription),
    subscriptionId,
    status,
    period: billingPeriodOf(subscription),
  });
  await applySubscription(writerId, environment.DATABASE, update, record);
  return true;
}

/** Routes mounted at /api/webhooks/stripe. */
export const stripeWebhookRoutes = new Hono<AppEnvironment>().post("/", capBodySize(BODY_BYTE_CAP), async (context) => {
  const signature = context.req.header("stripe-signature");
  if (!signature) {
    return context.json(apiError("invalid_signature", "stripe-signature header is missing."), 400);
  }
  const rawBody = await context.req.text();
  const event = await verifiedStripeEvent(context.env, rawBody, signature);
  if (!event) {
    return context.json(apiError("invalid_signature", "stripe-signature does not match the body."), 400);
  }
  const database = context.env.DATABASE;
  if (await isEventProcessed(event.id, database)) {
    return context.json({ received: true, duplicate: true });
  }
  const record = { eventId: event.id, type: event.type, receivedAt: Date.now() };
  const subscriptionId = subscriptionIdOf(event);
  if (!subscriptionId) {
    await recordEvent(record, database);
    return context.json({ received: true });
  }
  const origin = new URL(context.req.url).origin;
  if (!(await settleSubscription(context.env, { subscriptionId, origin, record }))) {
    return context.json(apiError("unknown_writer", `Subscription ${subscriptionId} has no metadata.${SUBSCRIPTION_METADATA_KEYS.writerId}.`), 422);
  }
  return context.json({ received: true });
});
