// A Writer's likes and reading in D1; the Writer comes first.

import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { NOT_READ, creditReading, type ReadingBeat, type ReadingCredit } from "../../core/achievements/index";
import { likes, readingProgress } from "../../db/schema";

const likeOf = (writerId: string, token: string) => and(eq(likes.writerId, writerId), eq(likes.token, token));

/** Like a Share link; true when this Writer never liked it before. */
export async function like(
  writerId: string,
  database: D1Database,
  liking: Readonly<{ token: string; now: number }>,
): Promise<boolean> {
  const connection = drizzle(database);
  const [inserted] = await connection.batch([
    connection
      .insert(likes)
      .values({ token: liking.token, writerId, createdAt: liking.now })
      .onConflictDoNothing()
      .returning({ token: likes.token }),
    connection.update(likes).set({ active: true }).where(likeOf(writerId, liking.token)),
  ]);
  return inserted.length > 0;
}

/** Take a like back; its row stays, so liking again counts nothing. */
export async function unlike(writerId: string, database: D1Database, token: string): Promise<void> {
  await drizzle(database).update(likes).set({ active: false }).where(likeOf(writerId, token));
}

/** One beat from a reader of a published Story. */
export type ReadingBeatAt = Readonly<{ treeId: string; beat: ReadingBeat; storyWords: number; now: number }>;

/** Credit a reading beat; undefined when another beat came first. */
export async function creditReadingBeat(
  readerId: string,
  database: D1Database,
  reading: ReadingBeatAt,
): Promise<ReadingCredit | undefined> {
  const connection = drizzle(database);
  const { treeId, beat, storyWords, now } = reading;
  const [row] = await connection
    .select({
      wordsReached: readingProgress.wordsReached,
      milliseconds: readingProgress.milliseconds,
      lastBeatAt: readingProgress.lastBeatAt,
      isFinished: readingProgress.finished,
    })
    .from(readingProgress)
    .where(and(eq(readingProgress.readerId, readerId), eq(readingProgress.treeId, treeId)));
  const seen = row ?? NOT_READ;
  const credit = creditReading(seen, { beat, storyWords, at: now });
  const { wordsReached, milliseconds, lastBeatAt, isFinished } = credit.progress;
  const progress = { wordsReached, milliseconds, lastBeatAt, finished: isFinished };
  // Two tabs cannot both be credited for the same stretch.
  const written = await connection
    .insert(readingProgress)
    .values({ readerId, treeId, ...progress })
    .onConflictDoUpdate({
      target: [readingProgress.readerId, readingProgress.treeId],
      set: progress,
      setWhere: sql`${readingProgress.lastBeatAt} is ${seen.lastBeatAt}`,
    })
    .returning({ treeId: readingProgress.treeId });
  return written.length > 0 ? credit : undefined;
}
