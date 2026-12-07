// A Writer's stats and earned achievements in D1; the Writer comes first.

import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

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

type Statement = BatchItem<"sqlite">;

// A write that keeps losing to others gives up loudly.
const ATTEMPTS = 3;

/** When a change happens, and the local host's own hidden achievements. */
export type Moment = Readonly<{ now: number; local: readonly HiddenAchievement[] }>;

type Held = Readonly<{ stats: WriterStats; version: number; story: StoryCounts }> & Standing;

const STORY_COLUMNS = {
  typedWords: storyStats.typedWords,
  writingMilliseconds: storyStats.writingMilliseconds,
  likesReceived: storyStats.likesReceived,
  publishes: storyStats.publishes,
};

// A stored row must still be a hidden achievement core can read.
const storedHidden = ({ position: _, ...row }: typeof hiddenAchievements.$inferSelect): HiddenAchievement =>
  hiddenAchievementSchema.parse(row);

// One round trip: stats, earned achievements, the hidden list, a Story.
async function readHeld(
  connection: DrizzleD1Database,
  writerId: string,
  reading: Readonly<{ local: readonly HiddenAchievement[]; storyId?: string }>,
): Promise<Held> {
  const [statsRows, earnedRows, hiddenRows, storyRows] = await connection.batch([
    connection
      .select({ version: writerStats.version, stats: writerStats.stats })
      .from(writerStats)
      .where(eq(writerStats.writerId, writerId)),
    connection
      .select({ id: earnedAchievements.achievementId, earnedAt: earnedAchievements.earnedAt })
      .from(earnedAchievements)
      .where(eq(earnedAchievements.writerId, writerId)),
    connection.select().from(hiddenAchievements).orderBy(asc(hiddenAchievements.position)),
    connection.select(STORY_COLUMNS).from(storyStats).where(eq(storyStats.treeId, reading.storyId ?? "")),
  ]);
  const [statsRow] = statsRows;
  const stats = statsRow === undefined ? FRESH_STATS : writerStatsSchema.parse(statsRow.stats);
  return {
    stats,
    version: statsRow?.version ?? 0,
    counts: stats.counts,
    earnedAt: new Map(earnedRows.map((row) => [row.id, row.earnedAt])),
    hidden: [...hiddenRows.map(storedHidden), ...reading.local],
    story: storyRows[0] ?? FRESH_STORY_COUNTS,
  };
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

const insertEarned = (connection: DrizzleD1Database, rows: ReturnType<typeof earnedBy>): Statement[] =>
  rows.length === 0 ? [] : [connection.insert(earnedAchievements).values(rows).onConflictDoNothing()];

async function runAll(connection: DrizzleD1Database, statements: readonly Statement[]): Promise<void> {
  const [first, ...rest] = statements;
  if (first !== undefined) {
    await connection.batch([first, ...rest]);
  }
}

const gaveUp = (writerId: string): Error =>
  new Error(`Writer ${writerId}'s stats changed ${ATTEMPTS} times while being written`);

/** Change a Writer's stats, then award what the new counts earn. */
export async function changeStats(
  writerId: string,
  database: D1Database,
  changing: Moment & Readonly<{ change: StatsChange }>,
): Promise<void> {
  const connection = drizzle(database);
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const held = await readHeld(connection, writerId, { local: changing.local });
    const stats = changing.change(held.stats);
    if (await writeIfUnchanged(connection, writerId, { seenVersion: held.version, stats })) {
      await runAll(connection, insertEarned(connection, earnedBy(writerId, held, { stats, now: changing.now })));
      return;
    }
  }
  throw gaveUp(writerId);
}

// Adds to a Story's counts, making its row when it has none.
function raiseStory(connection: DrizzleD1Database, treeId: string, amounts: Partial<StoryCounts>) {
  const { typedWords = 0, writingMilliseconds = 0, likesReceived = 0, publishes = 0 } = amounts;
  return connection
    .insert(storyStats)
    .values({ treeId, typedWords, writingMilliseconds, likesReceived, publishes })
    .onConflictDoUpdate({
      target: storyStats.treeId,
      set: {
        typedWords: sql`${storyStats.typedWords} + ${typedWords}`,
        writingMilliseconds: sql`${storyStats.writingMilliseconds} + ${writingMilliseconds}`,
        likesReceived: sql`${storyStats.likesReceived} + ${likesReceived}`,
        publishes: sql`${storyStats.publishes} + ${publishes}`,
      },
    });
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

/** A beat on the Owner's Story, and a change riding with it. */
export type Beat = Moment & Readonly<{ treeId: string; beat: WritingBeat; localTime: LocalTime; also: StatsChange }>;

/** Credit a beat; answers what it earned and the Story's badges. */
export async function creditBeat(
  writerId: string,
  database: D1Database,
  crediting: Beat,
): Promise<Readonly<{ earned: number; badges: NamedBadge[] }>> {
  const connection = drizzle(database);
  const { treeId, beat, now, localTime } = crediting;
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const held = await readHeld(connection, writerId, { local: crediting.local, storyId: treeId });
    const credit = creditWriting(held.stats, { beat, story: held.story, at: now, local: localTime });
    const stats = crediting.also(credit.stats);
    if (await writeIfUnchanged(connection, writerId, { seenVersion: held.version, stats })) {
      const earned = earnedBy(writerId, held, { stats, now });
      const raise = { typedWords: credit.words, writingMilliseconds: credit.milliseconds };
      await runAll(connection, [raiseStory(connection, treeId, raise), ...insertEarned(connection, earned)]);
      const story = {
        ...held.story,
        typedWords: held.story.typedWords + credit.words,
        writingMilliseconds: held.story.writingMilliseconds + credit.milliseconds,
      };
      return { earned: earned.length, badges: namedBadgesOf(story) };
    }
  }
  throw gaveUp(writerId);
}

/** What the Writer has, for their Achievements page. */
export function loadStanding(writerId: string, database: D1Database, local: readonly HiddenAchievement[]): Promise<Standing> {
  return readHeld(drizzle(database), writerId, { local });
}

/** The Owner's Story's counts; undefined when it is not their Story. */
export async function storyCountsOf(ownerId: string, database: D1Database, treeId: string): Promise<StoryCounts | undefined> {
  const [row] = await drizzle(database)
    .select({ ...STORY_COLUMNS, treeId: trees.id })
    .from(trees)
    .leftJoin(storyStats, eq(storyStats.treeId, trees.id))
    .where(and(eq(trees.id, treeId), eq(trees.ownerId, ownerId), eq(trees.kind, "story")));
  if (row === undefined) {
    return undefined;
  }
  return {
    typedWords: row.typedWords ?? 0,
    writingMilliseconds: row.writingMilliseconds ?? 0,
    likesReceived: row.likesReceived ?? 0,
    publishes: row.publishes ?? 0,
  };
}

/** Earned achievements no notice has shown yet, oldest first. */
export async function listUnnoticed(
  writerId: string,
  database: D1Database,
  local: readonly HiddenAchievement[],
): Promise<Award[]> {
  const connection = drizzle(database);
  const [earnedRows, hiddenRows] = await connection.batch([
    connection
      .select({ id: earnedAchievements.achievementId, earnedAt: earnedAchievements.earnedAt })
      .from(earnedAchievements)
      .where(and(eq(earnedAchievements.writerId, writerId), isNull(earnedAchievements.noticedAt)))
      .orderBy(asc(earnedAchievements.earnedAt)),
    connection.select().from(hiddenAchievements),
  ]);
  const shown: readonly ShownAchievement[] = [...OPEN_ACHIEVEMENTS, ...hiddenRows.map(storedHidden), ...local];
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
