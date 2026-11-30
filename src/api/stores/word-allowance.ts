// The Word allowance guard: a last batch statement that fails past it.
// A Writer over the allowance may still lower or keep the total.

import { eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

import { parsePlan, type Plan } from "../../core/accounts/index";
import { user } from "../../db/schema";

type Statement = BatchItem<"sqlite">;

/** A batch's statements; D1 runs them as one transaction. */
export type Batch = readonly [Statement, ...Statement[]];

// Appears in the D1 error when the guard fails.
const GUARD_MARK = "word_allowance_exceeded";

function storyWordTotal(ownerId: string): SQL<number> {
  return sql<number>`(select coalesce(sum(story.word_count), 0) from trees story
    where story.owner_id = ${ownerId} and story.kind = 'story')`;
}

/** The allowance and the Word total read before a write. */
export type WordLimits = Readonly<{ wordAllowance: number; wordTotalBefore: number }>;

/** The Owner's Plan and Story Word total, in one query. */
export async function planAndWordTotalOf(
  ownerId: string,
  database: D1Database,
): Promise<Readonly<{ plan: Plan; wordTotal: number }>> {
  const [row] = await drizzle(database)
    .select({ plan: user.plan, wordTotal: storyWordTotal(ownerId) })
    .from(user)
    .where(eq(user.id, ownerId));
  if (row === undefined) {
    throw new Error(`Writer ${ownerId} has a session but no user row`);
  }
  return { plan: parsePlan(row.plan), wordTotal: row.wordTotal };
}

// Fails, rolling the batch back, when the final total breaks fitsAllowance.
// It reads the Owner's own user row, which always exists.
function allowanceGuard(connection: DrizzleD1Database, ownerId: string, limits: WordLimits): Statement {
  const total = storyWordTotal(ownerId);
  const isOver = sql`${total} > ${limits.wordAllowance} and ${total} > ${limits.wordTotalBefore}`;
  const guard = sql`json_extract('{}', case when ${isOver} then ${GUARD_MARK} else '$' end)`;
  return connection.select({ guard }).from(user).where(eq(user.id, ownerId));
}

function isGuardFailure(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.message.includes(GUARD_MARK) || isGuardFailure(error.cause);
}

/** Run a batch; false, storing nothing, when it breaks the allowance. */
export async function batchWithinAllowance(
  connection: DrizzleD1Database,
  ownerId: string,
  batch: Batch,
  limits: WordLimits,
): Promise<boolean> {
  try {
    await connection.batch([...batch, allowanceGuard(connection, ownerId, limits)]);
    return true;
  } catch (error) {
    if (!isGuardFailure(error)) {
      throw error;
    }
    return false;
  }
}
