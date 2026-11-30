// The wire shape of GET /api/me.

import * as validation from "zod";

import { billingPeriodSchema, type BillingInterval } from "./billing-period";
import { PLANS, isPaid, wordAllowanceFor, type Plan } from "./plans";

/** A Writer's Plan, Billing period, Word total, and Word allowance. */
export const meResponseSchema = validation.object({
  plan: validation.enum(PLANS),
  billingPeriod: billingPeriodSchema.nullable(),
  wordTotal: validation.number(),
  wordAllowance: validation.number(),
});

/** What GET /api/me answers. */
export type MeResponse = Readonly<validation.infer<typeof meResponseSchema>>;

/** The billing facts on a Writer's row; null before any Subscription. */
export type StoredBilling = Readonly<{
  plan: Plan;
  interval: BillingInterval | null;
  periodEnd: number | null;
  cancelAtPeriodEnd: boolean;
}>;

/** Build the MeResponse; a free Plan shows no Billing period. */
export function meResponseFor(billing: StoredBilling, wordTotal: number): MeResponse {
  const { plan, interval, periodEnd, cancelAtPeriodEnd } = billing;
  const hasPeriod = isPaid(plan) && interval !== null && periodEnd !== null;
  return {
    plan,
    billingPeriod: hasPeriod ? { interval, periodEnd, cancelAtPeriodEnd } : null,
    wordTotal,
    wordAllowance: wordAllowanceFor(plan),
  };
}
