// The write guard: a last batch statement that fails past a ceiling.

import { and, eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import { QueryBuilder, type SQLiteColumn, type SQLiteTable } from "drizzle-orm/sqlite-core";

import { parsePlan, type Plan } from "../../core/accounts/index";
import { shareLinks, trees, user } from "../../db/schema";

/** One statement of a D1 batch. */
export type Statement = BatchItem<"sqlite">;

// D1 binds at most 100 parameters in one statement.
const BOUND_PARAMETER_CAP = 99;

/** Builds subqueries that no connection runs alone. */
export const subqueries = new QueryBuilder();

/** Items split into runs of at most size. */
function chunked<Item>(items: readonly Item[], size: number): Item[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

/** Rows split so each insert binds within D1's parameter cap. */
export function insertChunks<Row extends object>(rows: readonly Row[]): Row[][] {
  const [first] = rows;
  return first === undefined ? [] : chunked(rows, Math.floor(BOUND_PARAMETER_CAP / Object.keys(first).length));
}

/** Values split so each statement binds them beside fixed parameters. */
export const parameterChunks = <Item>(items: readonly Item[], fixedCount: number): Item[][] =>
  chunked(items, BOUND_PARAMETER_CAP - fixedCount);

/** A column's total over its rows; zero when there are none. */
export const totalOf = (column: SQLiteColumn): SQL<number> => sql<number>`coalesce(sum(${column}), 0)`;

/** A subquery: a text column's UTF-8 bytes over the matching rows. */
export function textBytesOf(table: SQLiteTable, text: SQLiteColumn, where: SQL | undefined): SQL<number> {
  const bytes = sql<number>`coalesce(sum(length(cast(${text} as blob))), 0)`;
  return sql<number>`${subqueries.select({ bytes }).from(table).where(where)}`;
}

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
  const isStory = and(eq(trees.ownerId, writerId), eq(trees.kind, "story"));
  return sql<number>`${subqueries.select({ total: totalOf(trees.wordCount) }).from(trees).where(isStory)}`;
}

// A published Story's copy counts too.
function storedTextBytes(writerId: string): SQL<number> {
  const treeBytes = subqueries.select({ total: totalOf(trees.textBytes) }).from(trees).where(eq(trees.ownerId, writerId));
  const linkBytes = subqueries
    .select({ total: totalOf(shareLinks.textBytes) })
    .from(shareLinks)
    .where(eq(shareLinks.ownerId, writerId));
  return sql<number>`(${treeBytes} + ${linkBytes})`;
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
