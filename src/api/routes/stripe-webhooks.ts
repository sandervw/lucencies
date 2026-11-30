// POST /api/webhooks/stripe: verify, dedupe, refetch, then set the Plan.

import { Hono } from "hono";
import type { Stripe } from "stripe";

import {
  billingPeriodFrom,
  needsCancellation,
  shouldApplySubscription,
  subscriptionUpdateFor,
  type BillingPeriod,
} from "../../core/accounts/index";
import { apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import {
  applySubscription,
  getBillingAccount,
  isEventProcessed,
  recordEvent,
  type WebhookEventRecord,
} from "../stores/billing-accounts";
import { createStripe, verifiedStripeEvent } from "../stripe-client";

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

// Apply fresh Subscription state; false when it names no Writer.
async function settleSubscription(
  environment: CloudflareBindings,
  subscriptionId: string,
  record: WebhookEventRecord,
): Promise<boolean> {
  // Fetching fresh state makes delivery order irrelevant.
  const stripe = createStripe(environment);
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const ownerId = subscription.metadata["userId"];
  if (!ownerId) {
    return false;
  }
  const account = await getBillingAccount(ownerId, environment.DATABASE);
  const incoming = { subscriptionId, status: subscription.status };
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
    status: subscription.status,
    period: billingPeriodOf(subscription),
  });
  await applySubscription(ownerId, environment.DATABASE, update, record);
  return true;
}

/** Routes mounted at /api/webhooks/stripe. */
export const stripeWebhookRoutes = new Hono<AppEnvironment>().post("/", async (context) => {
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
  if (!(await settleSubscription(context.env, subscriptionId, record))) {
    return context.json(apiError("unknown_owner", `Subscription ${subscriptionId} has no metadata.userId.`), 422);
  }
  return context.json({ received: true });
});
