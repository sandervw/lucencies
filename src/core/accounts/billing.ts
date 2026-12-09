// Prices, who may check out, and the Subscription-to-Plan mapping.

import * as validation from "zod";

import { BILLING_INTERVALS, type BillingInterval, type BillingPeriod } from "./billing-period";
import type { Plan } from "./plans";

/** The body of a checkout request: the chosen Interval. */
export const checkoutSchema = validation.object({ interval: validation.enum(BILLING_INTERVALS) });

const CHECKOUT_RETURN = { name: "checkout", value: "complete" };

/** The query a finished checkout returns to the Account page with. */
export const CHECKOUT_RETURN_QUERY = `${CHECKOUT_RETURN.name}=${CHECKOUT_RETURN.value}`;

/** True when an address's query marks a return from checkout. */
export const isCheckoutReturn = (search: string): boolean =>
  new URLSearchParams(search).get(CHECKOUT_RETURN.name) === CHECKOUT_RETURN.value;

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

/** Every status Stripe gives a Subscription. */
export const SUBSCRIPTION_STATUSES = [
  "incomplete",
  "incomplete_expired",
  "trialing",
  "active",
  "past_due",
  "canceled",
  "unpaid",
  "paused",
] as const;

/** A Subscription's status at Stripe. */
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

// Past due keeps access while Stripe retries the payment.
const PAID_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(["active", "trialing", "past_due"]);
// A Billable Subscription can still charge; deletion cancels it first.
const BILLABLE_STATUSES: ReadonlySet<SubscriptionStatus> = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "paused",
  "incomplete",
]);

/** The stored Subscription facts a Writer's row carries. */
export type SubscriptionState = Readonly<{ subscriptionId: string | null; status: SubscriptionStatus | null }>;

/** Read a Subscription status, rejecting one Stripe never sends. */
export function parseSubscriptionStatus(value: unknown): SubscriptionStatus {
  const status = SUBSCRIPTION_STATUSES.find((known) => known === value);
  if (status === undefined) {
    throw new Error(`Unknown subscription status: ${String(value)}`);
  }
  return status;
}

/** A Subscription that deletion must cancel: it has an id. */
export type BillableSubscription = SubscriptionState & Readonly<{ subscriptionId: string }>;

/** What a Subscription's fresh Stripe state sets on its Writer's row. */
export type SubscriptionUpdate = Readonly<{
  plan: Plan;
  stripeCustomerId: string;
  subscriptionId: string;
  status: SubscriptionStatus;
  period: BillingPeriod;
}>;

/** A Writer as checkout sees them. */
export type CheckoutWriter = SubscriptionState & Readonly<{ plan: Plan; isEmailVerified: boolean }>;

function planFromSubscription(status: SubscriptionStatus | null): Plan {
  return status !== null && PAID_STATUSES.has(status) ? "paid" : "free";
}

/** The row update for fresh Subscription facts; the Plan follows status. */
export function subscriptionUpdateFor(facts: Omit<SubscriptionUpdate, "plan">): SubscriptionUpdate {
  return { ...facts, plan: planFromSubscription(facts.status) };
}

/** False when an ended, older Subscription would overwrite a newer one. */
export function shouldApplySubscription(current: SubscriptionState, incoming: SubscriptionState): boolean {
  const isOtherSubscription = current.subscriptionId !== null && current.subscriptionId !== incoming.subscriptionId;
  const grantsNothing = planFromSubscription(incoming.status) === "free";
  return !(isOtherSubscription && grantsNothing);
}

/** True when deletion must cancel the stored Subscription first. */
export function needsCancellation(stored: SubscriptionState): stored is BillableSubscription {
  return stored.subscriptionId !== null && stored.status !== null && BILLABLE_STATUSES.has(stored.status);
}

/** True for a Plan that has a paid Plan above it. */
export function canUpgradeFrom(plan: Plan): boolean {
  return plan === "free";
}

/** True for a verified free Writer with no Subscription still billing. */
export function mayCheckOut(writer: CheckoutWriter): boolean {
  return writer.isEmailVerified && canUpgradeFrom(writer.plan) && !needsCancellation(writer);
}
