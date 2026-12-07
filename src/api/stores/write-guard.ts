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

function storyWordTotal(writerId: string): SQL<number> {
  return sql<number>`(select coalesce(sum(story.word_count), 0) from trees story
    where story.owner_id = ${writerId} and story.kind = 'story')`;
}

// A published Story's copy counts too.
function storedTextBytes(writerId: string): SQL<number> {
  return sql<number>`((select coalesce(sum(tree.text_bytes), 0) from trees tree where tree.owner_id = ${writerId})
    + (select coalesce(sum(link.text_bytes), 0) from share_links link where link.owner_id = ${writerId}))`;
}

/** The Writer's Word total: words across their Stories, archived included. */
export async function wordTotalOf(writerId: string, database: D1Database): Promise<number> {
  const [row] = await drizzle(database).select({ wordTotal: storyWordTotal(writerId) }).from(user).where(eq(user.id, writerId));
  return row?.wordTotal ?? 0;
}

/** The Writer's Plan and Word total, in one query. */
export async function planAndWordTotalOf(
  writerId: string,
  database: D1Database,
): Promise<Readonly<{ plan: Plan; wordTotal: number }>> {
  const [row] = await drizzle(database)
    .select({ plan: user.plan, wordTotal: storyWordTotal(writerId) })
    .from(user)
    .where(eq(user.id, writerId));
  if (row === undefined) {
    throw new Error(`Writer ${writerId} has a session but no user row`);
  }
  return { plan: parsePlan(row.plan), wordTotal: row.wordTotal };
}

// Fails, rolling the batch back, when a final total passes its ceiling.
// It reads the Writer's own user row, which always exists.
function ceilingGuard(connection: DrizzleD1Database, writerId: string, ceilings: Ceilings): Statement {
  const path = sql`case when ${storyWordTotal(writerId)} > ${ceilings.wordCeiling} then ${GUARD_MARKS.words}
    when ${storedTextBytes(writerId)} > ${ceilings.storageCeiling} then ${GUARD_MARKS.storage} else '$' end`;
  const guard = sql`json_extract('{}', ${path})`;
  return connection.select({ guard }).from(user).where(eq(user.id, writerId));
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
  writerId: string,
  batch: Batch,
  ceilings: Ceilings,
): Promise<PassedCeiling | undefined> {
  try {
    await connection.batch([...batch, ceilingGuard(connection, writerId, ceilings)]);
    return undefined;
  } catch (error) {
    const passed = passedCeilingIn(error);
    if (passed === undefined) {
      throw error;
    }
    return passed;
  }
}
