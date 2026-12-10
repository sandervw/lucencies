// A Writer's stats and earned achievements in D1; the Writer comes first.

import { and, asc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

import {
  FRESH_STATS,
  FRESH_STORY_COUNTS,
  OPEN_ACHIEVEMENTS,
  awardOf,
  creditWriting,
  hiddenAchievementSchema,
  newlyEarned,
  storyBadgesOf,
  writerStatsSchema,
  type Award,
  type HiddenAchievement,
  type LocalTime,
  type NamedBadge,
  type ShownAchievement,
  type Standing,
  type StatsChange,
  type StoryCounts,
  type WriterStats,
  type WritingBeat,
} from "../../core/achievements/index";
import { earnedAchievements, filledLeaves, hiddenAchievements, storyStats, trees, writerStats } from "../../db/schema";

// A write that keeps losing to others gives up loudly.
const ATTEMPTS = 3;

type Held = Readonly<{ stats: WriterStats; version: number }> & Standing;

const STORY_COLUMNS = {
  typedWords: storyStats.typedWords,
  writingMilliseconds: storyStats.writingMilliseconds,
  likesReceived: storyStats.likesReceived,
  publishes: storyStats.publishes,
} satisfies Record<keyof StoryCounts, SQLiteColumn>;

/** The query for a found Story's counts row, if any. */
export const selectStoryCounts = (connection: DrizzleD1Database, treeId: string) =>
  connection.select(STORY_COLUMNS).from(storyStats).where(eq(storyStats.treeId, treeId));

/** A Story's counts from its row; fresh when it has none. */
export const countsIn = (row: StoryCounts | null | undefined): StoryCounts => row ?? FRESH_STORY_COUNTS;

// A stored row must still be a hidden achievement core can read.
const storedHidden = ({ position: _, ...row }: typeof hiddenAchievements.$inferSelect): HiddenAchievement =>
  hiddenAchievementSchema.parse(row);

// One round trip: stats, earned achievements, and the hidden list.
async function readHeld(connection: DrizzleD1Database, writerId: string): Promise<Held> {
  const [statsRows, earnedRows, hiddenRows] = await connection.batch([
    connection
      .select({ version: writerStats.version, stats: writerStats.stats })
      .from(writerStats)
      .where(eq(writerStats.writerId, writerId)),
    connection
      .select({ id: earnedAchievements.achievementId, earnedAt: earnedAchievements.earnedAt })
      .from(earnedAchievements)
      .where(eq(earnedAchievements.writerId, writerId)),
    connection.select().from(hiddenAchievements).orderBy(asc(hiddenAchievements.position)),
  ]);
  const [statsRow] = statsRows;
  const stats = statsRow === undefined ? FRESH_STATS : writerStatsSchema.parse(statsRow.stats);
  return {
    stats,
    version: statsRow?.version ?? 0,
    counts: stats.counts,
    earnedAt: new Map(earnedRows.map((row) => [row.id, row.earnedAt])),
    hidden: hiddenRows.map(storedHidden),
  };
}

async function readStory(connection: DrizzleD1Database, treeId: string): Promise<StoryCounts> {
  const [row] = await selectStoryCounts(connection, treeId);
  return countsIn(row);
}

// Lands only if no other write came since the read.
async function writeIfUnchanged(
  connection: DrizzleD1Database,
  writerId: string,
  written: Readonly<{ seenVersion: number; stats: WriterStats }>,
): Promise<boolean> {
  const { seenVersion, stats } = written;
  const rows = await connection
    .insert(writerStats)
    .values({ writerId, version: seenVersion + 1, stats })
    .onConflictDoUpdate({
      target: writerStats.writerId,
      set: { version: seenVersion + 1, stats },
      setWhere: eq(writerStats.version, seenVersion),
    })
    .returning({ version: writerStats.version });
  return rows.length > 0;
}

// Achievements the new counts earn, each as a row to insert.
function earnedBy(writerId: string, held: Held, changed: Readonly<{ stats: WriterStats; now: number }>) {
  const rules: readonly ShownAchievement[] = [...OPEN_ACHIEVEMENTS, ...held.hidden];
  const earned = newlyEarned(rules, changed.stats.counts, new Set(held.earnedAt.keys()));
  return earned.map((achievement) => ({ writerId, achievementId: achievement.id, earnedAt: changed.now }));
}

async function insertEarned(connection: DrizzleD1Database, rows: ReturnType<typeof earnedBy>): Promise<void> {
  if (rows.length > 0) {
    await connection.insert(earnedAchievements).values(rows).onConflictDoNothing();
  }
}

// What one attempt reads beside the stats, and the stats it makes.
type StatsWrite<Beside, Made extends Readonly<{ stats: WriterStats }>> = Readonly<{
  now: number;
  readBeside: () => Promise<Beside>;
  make: (stats: WriterStats, beside: Beside) => Made;
}>;

// Read, make, and write the stats until no other write intervenes.
async function writeStats<Beside, Made extends Readonly<{ stats: WriterStats }>>(
  connection: DrizzleD1Database,
  writerId: string,
  writing: StatsWrite<Beside, Made>,
): Promise<Readonly<{ made: Made; earned: number }>> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const [held, beside] = await Promise.all([readHeld(connection, writerId), writing.readBeside()]);
    const made = writing.make(held.stats, beside);
    if (await writeIfUnchanged(connection, writerId, { seenVersion: held.version, stats: made.stats })) {
      const earned = earnedBy(writerId, held, { stats: made.stats, now: writing.now });
      await insertEarned(connection, earned);
      return { made, earned: earned.length };
    }
  }
  throw new Error(`Writer ${writerId}'s stats changed ${ATTEMPTS} times while being written`);
}

/** Change a Writer's stats; answers how many achievements that earned. */
export async function changeStats(
  writerId: string,
  database: D1Database,
  changing: Readonly<{ now: number; change: StatsChange }>,
): Promise<number> {
  const { earned } = await writeStats(drizzle(database), writerId, {
    now: changing.now,
    readBeside: () => Promise.resolve(undefined),
    make: (stats) => ({ stats: changing.change(stats) }),
  });
  return earned;
}

// Adds to a Story's counts, making its row when it has none.
function raiseStory(connection: DrizzleD1Database, treeId: string, amounts: Partial<StoryCounts>) {
  const raise: StoryCounts = { ...FRESH_STORY_COUNTS, ...amounts };
  const raised = {
    typedWords: sql`${storyStats.typedWords} + ${raise.typedWords}`,
    writingMilliseconds: sql`${storyStats.writingMilliseconds} + ${raise.writingMilliseconds}`,
    likesReceived: sql`${storyStats.likesReceived} + ${raise.likesReceived}`,
    publishes: sql`${storyStats.publishes} + ${raise.publishes}`,
  } satisfies Record<keyof StoryCounts, SQL>;
  return connection
    .insert(storyStats)
    .values({ treeId, ...raise })
    .onConflictDoUpdate({ target: storyStats.treeId, set: raised });
}

/** Add to one Story's counts; answers them as they now stand. */
export async function raiseStoryCounts(
  database: D1Database,
  treeId: string,
  amounts: Partial<StoryCounts>,
): Promise<StoryCounts> {
  const [story] = await raiseStory(drizzle(database), treeId, amounts).returning(STORY_COLUMNS);
  if (story === undefined) {
    throw new Error(`Raising the counts of Story ${treeId} answered no row`);
  }
  return story;
}

const namedBadgesOf = (story: StoryCounts): NamedBadge[] => storyBadgesOf(story).map(({ id, name }) => ({ id, name }));

/** A beat on the Owner's Story, at the Worker's time. */
export type Beat = Readonly<{ now: number; treeId: string; beat: WritingBeat; localTime: LocalTime }>;

/** What a beat was credited: achievements, words, and the Story's badges. */
export type CreditedBeat = Readonly<{ earned: number; words: number; badges: NamedBadge[] }>;

/** Credit a beat to the Writer, then to the Story. */
export async function creditBeat(writerId: string, database: D1Database, crediting: Beat): Promise<CreditedBeat> {
  const connection = drizzle(database);
  const { treeId, beat, now, localTime } = crediting;
  const { made: credit, earned } = await writeStats(connection, writerId, {
    now,
    readBeside: () => readStory(connection, treeId),
    make: (stats, story) => creditWriting(stats, { beat, story, at: now, local: localTime }),
  });
  const raise = { typedWords: credit.words, writingMilliseconds: credit.milliseconds };
  const raised = await raiseStoryCounts(database, treeId, raise);
  return { earned, words: credit.words, badges: namedBadgesOf(raised) };
}

/** What the Writer has, for their Achievements page. */
export function loadStanding(writerId: string, database: D1Database): Promise<Standing> {
  return readHeld(drizzle(database), writerId);
}

/** The counts of every Story the Writer has that earned something. */
export function listStoryCounts(ownerId: string, database: D1Database): Promise<StoryCounts[]> {
  return drizzle(database)
    .select(STORY_COLUMNS)
    .from(storyStats)
    .innerJoin(trees, eq(trees.id, storyStats.treeId))
    .where(and(eq(trees.ownerId, ownerId), eq(trees.kind, "story")));
}

/** The Owner's Story's counts; undefined when it is not their Story. */
export async function storyCountsOf(ownerId: string, database: D1Database, treeId: string): Promise<StoryCounts | undefined> {
  const [row] = await drizzle(database)
    .select({ treeId: trees.id, story: STORY_COLUMNS })
    .from(trees)
    .leftJoin(storyStats, eq(storyStats.treeId, trees.id))
    .where(and(eq(trees.id, treeId), eq(trees.ownerId, ownerId), eq(trees.kind, "story")));
  return row === undefined ? undefined : countsIn(row.story);
}

/** Earned achievements no notice has shown yet, oldest first. */
export async function listUnnoticed(writerId: string, database: D1Database): Promise<Award[]> {
  const connection = drizzle(database);
  const [earnedRows, hiddenRows] = await connection.batch([
    connection
      .select({ id: earnedAchievements.achievementId, earnedAt: earnedAchievements.earnedAt })
      .from(earnedAchievements)
      .where(and(eq(earnedAchievements.writerId, writerId), isNull(earnedAchievements.noticedAt)))
      .orderBy(asc(earnedAchievements.earnedAt)),
    connection.select().from(hiddenAchievements),
  ]);
  const shown: readonly ShownAchievement[] = [...OPEN_ACHIEVEMENTS, ...hiddenRows.map(storedHidden)];
  return earnedRows.flatMap((row) => {
    const achievement = shown.find((listed) => listed.id === row.id);
    // An achievement since withdrawn has nothing to show.
    return achievement === undefined ? [] : [awardOf(achievement, row.earnedAt)];
  });
}

/** Record that notices have shown these achievements. */
export async function markNoticed(
  writerId: string,
  database: D1Database,
  noticed: Readonly<{ ids: readonly string[]; now: number }>,
): Promise<void> {
  if (noticed.ids.length === 0) {
    return;
  }
  await drizzle(database)
    .update(earnedAchievements)
    .set({ noticedAt: noticed.now })
    .where(
      and(
        eq(earnedAchievements.writerId, writerId),
        inArray(earnedAchievements.achievementId, [...noticed.ids]),
        isNull(earnedAchievements.noticedAt),
      ),
    );
}

/** Note a Leaf as filled; true the first time for this Leaf. */
export async function markLeafFilled(writerId: string, database: D1Database, nodeId: string): Promise<boolean> {
  const rows = await drizzle(database)
    .insert(filledLeaves)
    .values({ writerId, nodeId })
    .onConflictDoNothing()
    .returning({ nodeId: filledLeaves.nodeId });
  return rows.length > 0;
}
