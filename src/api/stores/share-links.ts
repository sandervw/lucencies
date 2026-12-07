// A Writer's Share links in D1; every function takes the Owner first.

import { and, asc, count, eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

import type { Published, PublishedNode, ShareLink, Sharing } from "../../core/trees/index";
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

/** The Owner's Share links, oldest first, named as their Trees are now. */
export async function listShareLinks(ownerId: string, database: D1Database): Promise<ShareLink[]> {
  return selectLinks(ownerId, database)
    .where(eq(shareLinks.ownerId, ownerId))
    .orderBy(asc(shareLinks.createdAt), asc(shareLinks.token));
}

/** The Owner's Share link for one Tree, or undefined. */
export async function loadShareLink(ownerId: string, database: D1Database, treeId: string): Promise<ShareLink | undefined> {
  const [link] = await selectLinks(ownerId, database).where(ownedLink(ownerId, treeId));
  return link;
}

/** How many Share links the Owner holds. */
export async function countShareLinks(ownerId: string, database: D1Database): Promise<number> {
  const [row] = await drizzle(database)
    .select({ linkCount: count() })
    .from(shareLinks)
    .where(eq(shareLinks.ownerId, ownerId));
  return row?.linkCount ?? 0;
}

/** A Story to publish, under its link's token. */
export type Publishing = Readonly<{
  treeId: string;
  token: string;
  published: Published;
  sharing: Sharing;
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
  const story = { publishedAt: now, showHeadings: publishing.sharing.showHeadings, name: published.name };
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

/** Share a Template; an existing link stays as it is. */
export async function shareTemplate(
  ownerId: string,
  database: D1Database,
  sharing: Readonly<{ treeId: string; token: string; now: number }>,
): Promise<void> {
  const { treeId, token, now } = sharing;
  await drizzle(database).insert(shareLinks).values({ token, treeId, ownerId, createdAt: now }).onConflictDoNothing();
}

/** Show or hide headings; false when the Owner has no such link. */
export async function setShowHeadings(
  ownerId: string,
  database: D1Database,
  change: Readonly<{ treeId: string; sharing: Sharing }>,
): Promise<boolean> {
  const updated = await drizzle(database)
    .update(shareLinks)
    .set({ showHeadings: change.sharing.showHeadings })
    .where(ownedLink(ownerId, change.treeId))
    .returning({ token: shareLinks.token });
  return updated.length > 0;
}

/** End the Tree's Share link; false when the Owner had none. */
export async function deleteShareLink(ownerId: string, database: D1Database, treeId: string): Promise<boolean> {
  const deleted = await drizzle(database)
    .delete(shareLinks)
    .where(ownedLink(ownerId, treeId))
    .returning({ token: shareLinks.token });
  return deleted.length > 0;
}
