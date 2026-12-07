// A Writer's Plan and Stripe fields, webhook dedupe, and account removal.

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import {
  parsePlan,
  parseSubscriptionStatus,
  type PenNameUpdate,
  type StoredBilling,
  type SubscriptionStatus,
  type SubscriptionUpdate,
} from "../../core/accounts/index";
import { processedWebhookEvents, user } from "../../db/schema";

/** One Writer's billing facts, as stored on their user row. */
export type WriterBilling = StoredBilling &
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
export async function loadWriterBilling(writerId: string, database: D1Database): Promise<WriterBilling | undefined> {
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
    .where(eq(user.id, writerId));
  if (!row) {
    return undefined;
  }
  const status = row.status === null ? null : parseSubscriptionStatus(row.status);
  return { ...row, plan: parsePlan(row.plan), status };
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
  writerId: string,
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
      .where(eq(user.id, writerId)),
    connection.insert(processedWebhookEvents).values(event).onConflictDoNothing(),
  ]);
}

/** The Writer's Pen name; null until they choose one. */
export async function penNameOf(writerId: string, database: D1Database): Promise<string | null> {
  const [row] = await drizzle(database).select({ penName: user.penName }).from(user).where(eq(user.id, writerId));
  if (row === undefined) {
    throw new Error(`Writer ${writerId} is not stored`);
  }
  return row.penName;
}

/** Save the Writer's Pen name. */
export async function savePenName(writerId: string, database: D1Database, update: PenNameUpdate): Promise<void> {
  await drizzle(database).update(user).set({ penName: update.penName }).where(eq(user.id, writerId));
}

/** Delete the Writer; foreign keys cascade to everything they own. */
export async function deleteWriter(writerId: string, database: D1Database): Promise<void> {
  await drizzle(database).delete(user).where(eq(user.id, writerId));
}
