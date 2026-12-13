// What a Share link shows; every function takes the token first.

import { and, asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { hasPenName } from "../../core/accounts/index";
import type { PartSummary, PublishedNode } from "../../core/trees/index";
import { publishedNodes, shareLinks, trees, user } from "../../db/schema";

type LinkTarget = Readonly<{ treeId: string; ownerId: string; penName: string }>;

/** A live link: a published Story's, or a shared Template's. */
export type LiveLink =
  | (LinkTarget & Readonly<{ kind: "story"; name: string; showHeadings: boolean }>)
  | (LinkTarget & Readonly<{ kind: "template" }>);

/** The token's link, or undefined when it is dead. */
export async function findLiveLink(token: string, database: D1Database): Promise<LiveLink | undefined> {
  const [row] = await drizzle(database)
    .select({
      treeId: shareLinks.treeId,
      ownerId: shareLinks.ownerId,
      kind: trees.kind,
      penName: user.name,
      name: shareLinks.name,
      showHeadings: shareLinks.showHeadings,
    })
    .from(shareLinks)
    .innerJoin(trees, and(eq(trees.id, shareLinks.treeId), eq(trees.ownerId, shareLinks.ownerId)))
    .innerJoin(user, eq(user.id, shareLinks.ownerId))
    .where(eq(shareLinks.token, token));
  if (row === undefined) {
    return undefined;
  }
  const { treeId, ownerId, penName, name, showHeadings } = row;
  // Sharing needs a Pen name first, and Publish names its copy.
  if (!hasPenName(penName)) {
    throw new Error(`Tree ${treeId} has a Share link, and its Owner no Pen name`);
  }
  if (row.kind === "template") {
    return { kind: "template", treeId, ownerId, penName };
  }
  if (name === null) {
    throw new Error(`Story ${treeId} has a Share link with no published name`);
  }
  return { kind: "story", treeId, ownerId, penName, name, showHeadings };
}

/** Each Part's name and words, in reading order. */
export async function listPartSummaries(token: string, database: D1Database): Promise<PartSummary[]> {
  return drizzle(database)
    .select({
      name: sql<string>`max(case when ${publishedNodes.position} = 0 then ${publishedNodes.name} end)`,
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
