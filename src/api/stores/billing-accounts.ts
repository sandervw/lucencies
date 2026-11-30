// A Writer's Plan and Stripe fields, webhook dedupe, and account removal.

import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import {
  parsePlan,
  parseSubscriptionStatus,
  type StoredBilling,
  type SubscriptionStatus,
  type SubscriptionUpdate,
} from "../../core/accounts/index";
import { processedWebhookEvents, trees, user } from "../../db/schema";

/** One Writer's billing facts, as stored on their user row. */
export type BillingAccount = StoredBilling &
  Readonly<{
    email: string;
    isEmailVerified: boolean;
    stripeCustomerId: string | null;
    subscriptionId: string | null;
    status: SubscriptionStatus | null;
  }>;

/** A Stripe event, recorded so a redelivery is skipped. */
export type WebhookEventRecord = Readonly<{ eventId: string; type: string; receivedAt: number }>;

/** The Writer's billing facts, or undefined when the Writer is gone. */
export async function getBillingAccount(ownerId: string, database: D1Database): Promise<BillingAccount | undefined> {
  const [row] = await drizzle(database)
    .select({
      email: user.email,
      isEmailVerified: user.emailVerified,
      plan: user.plan,
      stripeCustomerId: user.stripeCustomerId,
      subscriptionId: user.stripeSubscriptionId,
      status: user.subscriptionStatus,
      interval: user.billingInterval,
      periodEnd: user.currentPeriodEnd,
      cancelAtPeriodEnd: user.cancelAtPeriodEnd,
    })
    .from(user)
    .where(eq(user.id, ownerId));
  if (!row) {
    return undefined;
  }
  const status = row.status === null ? null : parseSubscriptionStatus(row.status);
  return { ...row, plan: parsePlan(row.plan), status };
}

/** The Word total: words across the Writer's Stories, archived included. */
export async function wordTotalOf(ownerId: string, database: D1Database): Promise<number> {
  const [row] = await drizzle(database)
    .select({ total: sql<number>`coalesce(sum(${trees.wordCount}), 0)` })
    .from(trees)
    .where(and(eq(trees.ownerId, ownerId), eq(trees.kind, "story")));
  return row?.total ?? 0;
}

/** True once an event ID has been handled. */
export async function isEventProcessed(eventId: string, database: D1Database): Promise<boolean> {
  const [row] = await drizzle(database)
    .select({ eventId: processedWebhookEvents.eventId })
    .from(processedWebhookEvents)
    .where(eq(processedWebhookEvents.eventId, eventId));
  return row !== undefined;
}

/** Record an event that changes no Writer. */
export async function recordEvent(event: WebhookEventRecord, database: D1Database): Promise<void> {
  await drizzle(database).insert(processedWebhookEvents).values(event).onConflictDoNothing();
}

/** Set the Writer's Plan and Stripe fields and record the event, atomically. */
export async function applySubscription(
  ownerId: string,
  database: D1Database,
  update: SubscriptionUpdate,
  event: WebhookEventRecord,
): Promise<void> {
  const connection = drizzle(database);
  await connection.batch([
    connection
      .update(user)
      .set({
        plan: update.plan,
        stripeCustomerId: update.stripeCustomerId,
        stripeSubscriptionId: update.subscriptionId,
        subscriptionStatus: update.status,
        billingInterval: update.period.interval,
        currentPeriodEnd: update.period.periodEnd,
        cancelAtPeriodEnd: update.period.cancelAtPeriodEnd,
        updatedAt: new Date(event.receivedAt),
      })
      .where(eq(user.id, ownerId)),
    connection.insert(processedWebhookEvents).values(event).onConflictDoNothing(),
  ]);
}

/** Delete the Writer; foreign keys cascade to everything they own. */
export async function deleteWriter(ownerId: string, database: D1Database): Promise<void> {
  await drizzle(database).delete(user).where(eq(user.id, ownerId));
}
