// The wire shape of GET /api/me.

import * as validation from "zod";

import { billingPeriodSchema, type BillingInterval } from "./billing-period";
import { PLANS, isPaid, wordAllowanceFor, type Plan } from "./plans";

/** A Writer's Plan, Billing period, words, and Pen name. */
export const meResponseSchema = validation.object({
  plan: validation.enum(PLANS),
  billingPeriod: billingPeriodSchema.nullable(),
  wordTotal: validation.number(),
  wordAllowance: validation.number(),
  penName: validation.string().nullable(),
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

/** What a Writer holds besides billing; no Pen name until chosen. */
export type StoredWriting = Readonly<{ wordTotal: number; penName: string | null }>;

/** Build the MeResponse; a free Plan shows no Billing period. */
export function meResponseFor(billing: StoredBilling, writing: StoredWriting): MeResponse {
  const { plan, interval, periodEnd, cancelAtPeriodEnd } = billing;
  const hasPeriod = isPaid(plan) && interval !== null && periodEnd !== null;
  return {
    plan,
    billingPeriod: hasPeriod ? { interval, periodEnd, cancelAtPeriodEnd } : null,
    wordTotal: writing.wordTotal,
    wordAllowance: wordAllowanceFor(plan),
    penName: writing.penName,
  };
}
