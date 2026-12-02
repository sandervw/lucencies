// The write guard: a last batch statement that fails past a ceiling.

import { eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

import { parsePlan, type Plan } from "../../core/accounts/index";
import { user } from "../../db/schema";

type Statement = BatchItem<"sqlite">;

/** A batch's statements; D1 runs them as one transaction. */
export type Batch = readonly [Statement, ...Statement[]];

/** The ceilings core gives for one write. */
export type Ceilings = Readonly<{ wordCeiling: number; storageCeiling: number }>;

const CEILING_NAMES = ["words", "storage"] as const;

/** The ceiling a refused batch would pass. */
export type PassedCeiling = (typeof CEILING_NAMES)[number];

// Each appears in the D1 error when its ceiling is passed.
const GUARD_MARKS: Readonly<Record<PassedCeiling, string>> = {
  words: "word_allowance_exceeded",
  storage: "storage_ceiling_exceeded",
};

function storyWordTotal(ownerId: string): SQL<number> {
  return sql<number>`(select coalesce(sum(story.word_count), 0) from trees story
    where story.owner_id = ${ownerId} and story.kind = 'story')`;
}

function storedTextBytes(ownerId: string): SQL<number> {
  return sql<number>`(select coalesce(sum(tree.text_bytes), 0) from trees tree where tree.owner_id = ${ownerId})`;
}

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

// Fails, rolling the batch back, when a final total passes its ceiling.
// It reads the Owner's own user row, which always exists.
function ceilingGuard(connection: DrizzleD1Database, ownerId: string, ceilings: Ceilings): Statement {
  const path = sql`case when ${storyWordTotal(ownerId)} > ${ceilings.wordCeiling} then ${GUARD_MARKS.words}
    when ${storedTextBytes(ownerId)} > ${ceilings.storageCeiling} then ${GUARD_MARKS.storage} else '$' end`;
  const guard = sql`json_extract('{}', ${path})`;
  return connection.select({ guard }).from(user).where(eq(user.id, ownerId));
}

function passedCeilingIn(error: unknown): PassedCeiling | undefined {
  if (!(error instanceof Error)) {
    return undefined;
  }
  const passed = CEILING_NAMES.find((name) => error.message.includes(GUARD_MARKS[name]));
  return passed ?? passedCeilingIn(error.cause);
}

/** Run a batch; names the ceiling it would pass, storing nothing. */
export async function batchWithinCeilings(
  connection: DrizzleD1Database,
  ownerId: string,
  batch: Batch,
  ceilings: Ceilings,
): Promise<PassedCeiling | undefined> {
  try {
    await connection.batch([...batch, ceilingGuard(connection, ownerId, ceilings)]);
    return undefined;
  } catch (error) {
    const passed = passedCeilingIn(error);
    if (passed === undefined) {
      throw error;
    }
    return passed;
  }
}
