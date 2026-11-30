// A paid Subscription's Interval, period end, and scheduled end.

import * as validation from "zod";

/** Every Interval we sell. */
export const BILLING_INTERVALS = ["monthly", "yearly"] as const;

/** How often a paid Subscription bills. */
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

/** The wire shape of a Billing period; times are epoch ms. */
export const billingPeriodSchema = validation.object({
  interval: validation.enum(BILLING_INTERVALS),
  periodEnd: validation.number(),
  cancelAtPeriodEnd: validation.boolean(),
});

/** How often it bills, when the period ends, whether billing stops. */
export type BillingPeriod = Readonly<validation.infer<typeof billingPeriodSchema>>;

/** The Stripe Subscription facts a Billing period comes from, in epoch seconds. */
export type StripePeriodFacts = Readonly<{
  recurringInterval: string;
  itemPeriodEnd: number;
  cancelAt: number | null;
  cancelAtPeriodEnd: boolean;
}>;

const INTERVALS = new Map<string, BillingInterval>([
  ["month", "monthly"],
  ["year", "yearly"],
]);

/** The Billing period in epoch ms; throws on Intervals we never sell. */
export function billingPeriodFrom(facts: StripePeriodFacts): BillingPeriod {
  const interval = INTERVALS.get(facts.recurringInterval);
  if (interval === undefined) {
    throw new Error(`Recurring interval "${facts.recurringInterval}" is neither month nor year`);
  }
  // Flexible billing schedules an end with cancel_at, classic with the flag.
  const scheduledEnd = facts.cancelAt;
  return {
    interval,
    periodEnd: (scheduledEnd ?? facts.itemPeriodEnd) * 1000,
    cancelAtPeriodEnd: facts.cancelAtPeriodEnd || scheduledEnd !== null,
  };
}
