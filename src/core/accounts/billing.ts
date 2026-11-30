// Prices, who may check out, and the Subscription-to-Plan mapping.

import * as validation from "zod";

import { BILLING_INTERVALS, type BillingInterval, type BillingPeriod } from "./billing-period";
import type { Plan } from "./plans";

/** The body of a checkout request: the chosen Interval. */
export const checkoutSchema = validation.object({ interval: validation.enum(BILLING_INTERVALS) });

/** Stripe price lookup keys, one per Interval. */
export const PRICE_LOOKUP_KEYS: Readonly<Record<BillingInterval, string>> = {
  monthly: "paid_monthly",
  yearly: "paid_yearly",
};

/** The Price in whole US dollars; matches the Stripe prices. */
export const PAID_PRICE_DOLLARS: Readonly<Record<BillingInterval, number>> = {
  monthly: 5,
  yearly: 48,
};

// Past due keeps access while Stripe retries the payment.
const PAID_STATUSES = new Set(["active", "trialing", "past_due"]);
// These statuses can still bill, so deletion cancels them first.
const BILLABLE_STATUSES = new Set(["active", "trialing", "past_due", "unpaid", "paused", "incomplete"]);

/** The stored Subscription facts a Writer's row carries. */
export type SubscriptionState = Readonly<{ subscriptionId: string | null; status: string | null }>;

/** A Subscription that deletion must cancel: it has an id. */
export type BillableSubscription = SubscriptionState & Readonly<{ subscriptionId: string }>;

/** What a Subscription's fresh Stripe state sets on its Writer's row. */
export type SubscriptionUpdate = Readonly<{
  plan: Plan;
  stripeCustomerId: string;
  subscriptionId: string;
  status: string;
  period: BillingPeriod;
}>;

/** A Writer as checkout sees them. */
export type CheckoutWriter = SubscriptionState & Readonly<{ plan: Plan; isEmailVerified: boolean }>;

function planFromSubscription(status: string): Plan {
  return PAID_STATUSES.has(status) ? "paid" : "free";
}

/** The row update for fresh Subscription facts; the Plan follows status. */
export function subscriptionUpdateFor(facts: Omit<SubscriptionUpdate, "plan">): SubscriptionUpdate {
  return { ...facts, plan: planFromSubscription(facts.status) };
}

/** False when an ended, older Subscription would overwrite a newer one. */
export function shouldApplySubscription(current: SubscriptionState, incoming: SubscriptionState): boolean {
  const isOtherSubscription = current.subscriptionId !== null && current.subscriptionId !== incoming.subscriptionId;
  const grantsNothing = planFromSubscription(incoming.status ?? "") === "free";
  return !(isOtherSubscription && grantsNothing);
}

/** True when deletion must cancel the stored Subscription first. */
export function needsCancellation(stored: SubscriptionState): stored is BillableSubscription {
  return stored.subscriptionId !== null && BILLABLE_STATUSES.has(stored.status ?? "");
}

/** True for a Plan that has a paid Plan above it. */
export function canUpgradeFrom(plan: Plan): boolean {
  return plan === "free";
}

/** True for a verified free Writer with no Subscription still billing. */
export function mayCheckOut(writer: CheckoutWriter): boolean {
  return writer.isEmailVerified && canUpgradeFrom(writer.plan) && !needsCancellation(writer);
}
