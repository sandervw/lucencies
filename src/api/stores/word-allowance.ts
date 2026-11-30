// The Word allowance guard: a last batch statement that fails past it.

import { eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { DrizzleD1Database } from "drizzle-orm/d1";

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

// A bad JSON path fails the statement, rolling the whole batch back.
// It reads the Owner's own user row, which always exists.
function allowanceGuard(connection: DrizzleD1Database, ownerId: string, wordAllowance: number): Statement {
  const isOver = sql`${storyWordTotal(ownerId)} > ${wordAllowance}`;
  const guard = sql`json_extract('{}', case when ${isOver} then ${GUARD_MARK} else '$' end)`;
  return connection.select({ guard }).from(user).where(eq(user.id, ownerId));
}

function isGuardFailure(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.message.includes(GUARD_MARK) || isGuardFailure(error.cause);
}

/** Run a batch; false, storing nothing, when Story words pass the allowance. */
export async function batchWithinAllowance(
  connection: DrizzleD1Database,
  ownerId: string,
  batch: Batch,
  wordAllowance: number | undefined,
): Promise<boolean> {
  if (wordAllowance === undefined) {
    await connection.batch(batch);
    return true;
  }
  try {
    await connection.batch([...batch, allowanceGuard(connection, ownerId, wordAllowance)]);
    return true;
  } catch (error) {
    if (!isGuardFailure(error)) {
      throw error;
    }
    return false;
  }
}
