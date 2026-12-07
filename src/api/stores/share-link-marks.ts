// A Share link's badges and likes; every function takes the token first.

import { and, count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { FRESH_STORY_COUNTS, type StoryCounts } from "../../core/achievements/index";
import { likes, publishedNodes, storyStats } from "../../db/schema";

/** A link's active likes, the reader's own, and its Story's counts. */
export type StoredMarks = Readonly<{ likeCount: number; isLiked: boolean; story: StoryCounts }>;

/** What the link's page shows about likes and badges, for one reader. */
export async function loadMarks(
  token: string,
  database: D1Database,
  shown: Readonly<{ treeId: string; readerId: string | undefined }>,
): Promise<StoredMarks> {
  const connection = drizzle(database);
  const isActive = and(eq(likes.token, token), eq(likes.active, true));
  const [counted, own, storyRows] = await connection.batch([
    connection.select({ likeCount: count() }).from(likes).where(isActive),
    connection
      .select({ token: likes.token })
      .from(likes)
      .where(and(isActive, eq(likes.writerId, shown.readerId ?? ""))),
    connection
      .select({
        typedWords: storyStats.typedWords,
        writingMilliseconds: storyStats.writingMilliseconds,
        likesReceived: storyStats.likesReceived,
        publishes: storyStats.publishes,
      })
      .from(storyStats)
      .where(eq(storyStats.treeId, shown.treeId)),
  ]);
  return {
    likeCount: counted[0]?.likeCount ?? 0,
    isLiked: own.length > 0,
    story: storyRows[0] ?? FRESH_STORY_COUNTS,
  };
}

/** The words in a published Story. */
export async function publishedWordCount(token: string, database: D1Database): Promise<number> {
  const [row] = await drizzle(database)
    .select({ words: sql<number>`coalesce(sum(${publishedNodes.wordCount}), 0)` })
    .from(publishedNodes)
    .where(eq(publishedNodes.token, token));
  return row?.words ?? 0;
}
