// A Writer's Share links in D1; every function takes the Owner first.

import { and, asc, count, eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

import type { Headings, Published, PublishedNode, ShareLink, TreeKind } from "../../core/trees/index";
import { publishedNodes, shareLinks, trees } from "../../db/schema";
import { batchWithinCeilings, type Batch, type Ceilings, type PassedCeiling } from "./write-guard";

type Statement = BatchItem<"sqlite">;

// D1 binds at most 100 parameters in one statement.
const BOUND_PARAMETER_CAP = 99;
const PUBLISHED_COLUMN_COUNT = 7;
const ROWS_PER_INSERT = Math.floor(BOUND_PARAMETER_CAP / PUBLISHED_COLUMN_COUNT);

const ownedLink = (ownerId: string, treeId: string) => and(eq(shareLinks.ownerId, ownerId), eq(shareLinks.treeId, treeId));

// True only when the Owner holds the token's link.
function ownsToken(ownerId: string, token: string): SQL {
  return sql`exists (select 1 from share_links link where link.token = ${token} and link.owner_id = ${ownerId})`;
}

function chunked<Item>(items: readonly Item[], size: number): Item[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

function selectLinks(ownerId: string, database: D1Database) {
  return drizzle(database)
    .select({
      token: shareLinks.token,
      treeId: shareLinks.treeId,
      kind: trees.kind,
      name: trees.name,
      createdAt: shareLinks.createdAt,
      publishedAt: shareLinks.publishedAt,
      showHeadings: shareLinks.showHeadings,
      changedAt: trees.updatedAt,
    })
    .from(shareLinks)
    .innerJoin(trees, and(eq(trees.id, shareLinks.treeId), eq(trees.ownerId, ownerId)));
}

type LinkRow = Readonly<{
  token: string;
  treeId: string;
  kind: TreeKind;
  name: string;
  createdAt: number;
  publishedAt: number | null;
  showHeadings: boolean;
  changedAt: number;
}>;

// A Story's link is written by Publish, which dates it.
function linkOf(row: LinkRow): ShareLink {
  const { token, treeId, name, createdAt, publishedAt, showHeadings, changedAt } = row;
  if (row.kind === "template") {
    return { kind: "template", token, treeId, name, createdAt };
  }
  if (publishedAt === null) {
    throw new Error(`Story ${treeId} has a Share link that was never published`);
  }
  return { kind: "story", token, treeId, name, createdAt, publishedAt, showHeadings, changedAt };
}

/** The Owner's Share links, oldest first, named as their Trees are now. */
export async function listShareLinks(ownerId: string, database: D1Database): Promise<ShareLink[]> {
  const rows = await selectLinks(ownerId, database)
    .where(eq(shareLinks.ownerId, ownerId))
    .orderBy(asc(shareLinks.createdAt), asc(shareLinks.token));
  return rows.map(linkOf);
}

/** The Owner's Share link for one Tree, or undefined. */
export async function loadShareLink(ownerId: string, database: D1Database, treeId: string): Promise<ShareLink | undefined> {
  const [row] = await selectLinks(ownerId, database).where(ownedLink(ownerId, treeId));
  return row === undefined ? undefined : linkOf(row);
}

/** How many Share links the Owner holds. */
export async function countShareLinks(ownerId: string, database: D1Database): Promise<number> {
  const [row] = await drizzle(database)
    .select({ linkCount: count() })
    .from(shareLinks)
    .where(eq(shareLinks.ownerId, ownerId));
  if (row === undefined) {
    throw new Error(`Counting the Share links of Writer ${ownerId} answered no row`);
  }
  return row.linkCount;
}

/** A Story to publish, under its link's token. */
export type Publishing = Readonly<{
  treeId: string;
  token: string;
  published: Published;
  headings: Headings;
  ceilings: Ceilings;
  now: number;
}>;

function insertPublished(connection: DrizzleD1Database, token: string, rows: readonly PublishedNode[]): Statement[] {
  const values = rows.map((row) => ({ token, ...row }));
  return chunked(values, ROWS_PER_INSERT).map((chunk) => connection.insert(publishedNodes).values(chunk));
}

// Sums the stored rows' text in SQL, after they are written.
function publishedTextBytes(token: string): SQL<number> {
  return sql<number>`(select coalesce(sum(length(cast(row.text as blob))), 0) from published_nodes row
    where row.token = ${token})`;
}

/** Publish or republish a Story; names a ceiling it would pass. */
export async function publishStory(
  ownerId: string,
  database: D1Database,
  publishing: Publishing,
): Promise<PassedCeiling | undefined> {
  const connection = drizzle(database);
  const { treeId, token, published, now } = publishing;
  const story = { publishedAt: now, showHeadings: publishing.headings.showHeadings, name: published.name };
  const batch: Batch = [
    connection
      .insert(shareLinks)
      .values({ token, treeId, ownerId, createdAt: now, ...story })
      .onConflictDoUpdate({ target: shareLinks.treeId, set: story, setWhere: eq(shareLinks.ownerId, ownerId) }),
    connection.delete(publishedNodes).where(and(eq(publishedNodes.token, token), ownsToken(ownerId, token))),
    ...insertPublished(connection, token, published.nodes),
    connection
      .update(shareLinks)
      .set({ textBytes: publishedTextBytes(token) })
      .where(and(eq(shareLinks.token, token), eq(shareLinks.ownerId, ownerId))),
  ];
  return batchWithinCeilings(connection, ownerId, batch, publishing.ceilings);
}

/** Share a Template; false when its link was already there. */
export async function shareTemplate(
  ownerId: string,
  database: D1Database,
  sharing: Readonly<{ treeId: string; token: string; now: number }>,
): Promise<boolean> {
  const { treeId, token, now } = sharing;
  const added = await drizzle(database)
    .insert(shareLinks)
    .values({ token, treeId, ownerId, createdAt: now })
    .onConflictDoNothing()
    .returning({ token: shareLinks.token });
  return added.length > 0;
}

/** Show or hide the headings of the Owner's published Story. */
export async function setShowHeadings(
  ownerId: string,
  database: D1Database,
  change: Readonly<{ treeId: string; headings: Headings }>,
): Promise<void> {
  await drizzle(database)
    .update(shareLinks)
    .set({ showHeadings: change.headings.showHeadings })
    .where(ownedLink(ownerId, change.treeId));
}

/** End the Tree's Share link; false when the Owner had none. */
export async function deleteShareLink(ownerId: string, database: D1Database, treeId: string): Promise<boolean> {
  const deleted = await drizzle(database)
    .delete(shareLinks)
    .where(ownedLink(ownerId, treeId))
    .returning({ token: shareLinks.token });
  return deleted.length > 0;
}
