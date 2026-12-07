// What a Share link shows; every function takes the token first.

import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { PartSummary, PublishedNode, TreeKind } from "../../core/trees/index";
import { publishedNodes, shareLinks, trees, user } from "../../db/schema";

/** A live link: its Tree, Owner, Pen name, and published fields. */
export type LiveLink = Readonly<{
  treeId: string;
  ownerId: string;
  kind: TreeKind;
  penName: string;
  name: string | null;
  showHeadings: boolean;
}>;

/** The token's link, or undefined when it is dead. */
export async function findLiveLink(token: string, database: D1Database): Promise<LiveLink | undefined> {
  const [row] = await drizzle(database)
    .select({
      treeId: shareLinks.treeId,
      ownerId: shareLinks.ownerId,
      kind: trees.kind,
      penName: user.penName,
      name: shareLinks.name,
      showHeadings: shareLinks.showHeadings,
    })
    .from(shareLinks)
    .innerJoin(trees, and(eq(trees.id, shareLinks.treeId), eq(trees.ownerId, shareLinks.ownerId)))
    .innerJoin(user, eq(user.id, shareLinks.ownerId))
    .where(and(eq(shareLinks.token, token), isNotNull(user.penName)));
  // The filter above keeps only rows with a Pen name.
  return row === undefined || row.penName === null ? undefined : { ...row, penName: row.penName };
}

/** Each Part's name and words, in reading order. */
export async function listPartSummaries(token: string, database: D1Database): Promise<PartSummary[]> {
  return drizzle(database)
    .select({
      name: sql<string>`coalesce(max(case when ${publishedNodes.position} = 0 then ${publishedNodes.name} end), '')`,
      wordCount: sql<number>`sum(${publishedNodes.wordCount})`,
    })
    .from(publishedNodes)
    .where(eq(publishedNodes.token, token))
    .groupBy(publishedNodes.part)
    .orderBy(asc(publishedNodes.part));
}

/** One Part's rows in reading order; empty when it does not exist. */
export async function loadPart(token: string, database: D1Database, part: number): Promise<PublishedNode[]> {
  return drizzle(database)
    .select({
      part: publishedNodes.part,
      position: publishedNodes.position,
      level: publishedNodes.level,
      name: publishedNodes.name,
      text: publishedNodes.text,
      wordCount: publishedNodes.wordCount,
    })
    .from(publishedNodes)
    .where(and(eq(publishedNodes.token, token), eq(publishedNodes.part, part)))
    .orderBy(asc(publishedNodes.position));
}
