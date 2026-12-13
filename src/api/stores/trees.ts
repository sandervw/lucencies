// Trees and their Nodes in D1; every function takes the Owner first.
// The write guard checks every write's batch in SQL.

import { and, asc, count, desc, eq, inArray, isNotNull, isNull, notExists, sql, type SQL } from "drizzle-orm";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import { alias } from "drizzle-orm/sqlite-core";

import {
  isStoryDone,
  readStoredTree,
  storedNodesOf,
  wordCountOf,
  type StoredNode,
  type StoredTree,
  type TemplateNode,
  type Tree,
  type TreeKind,
  type TreeSummary,
} from "../../core/trees/index";
import { nodes, trees } from "../../db/schema";
import {
  batchWithinCeilings,
  insertChunks,
  parameterChunks,
  subqueries,
  textBytesOf,
  totalOf,
  type Batch,
  type Ceilings,
  type PassedCeiling,
  type Statement,
} from "./write-guard";

type NodeText = typeof nodes.text | SQL.Aliased<string>;
type Owned = Readonly<{ ownerId: string; treeId: string }>;
type NodeChanges = Partial<Omit<StoredNode, "id">>;

const ownedTree = (ownerId: string, treeId: string) => and(eq(trees.ownerId, ownerId), eq(trees.id, treeId));
const ownedNodes = (ownerId: string, treeId: string) => and(eq(nodes.ownerId, ownerId), eq(nodes.treeId, treeId));
const ownedNode = (owned: Owned, nodeId: string) => and(ownedNodes(owned.ownerId, owned.treeId), eq(nodes.id, nodeId));

// Parents come before children, so each chunk's parents already exist.
function insertNodes(connection: DrizzleD1Database, owned: Owned, rows: readonly StoredNode[]): Statement[] {
  const values = rows.map((row) => ({ ...row, ...owned }));
  return insertChunks(values).map((chunk) => connection.insert(nodes).values(chunk));
}

// Two parameters name the Owner and Tree; the rest name Nodes.
function deleteNodes(connection: DrizzleD1Database, owned: Owned, nodeIds: readonly string[]): Statement[] {
  return parameterChunks(nodeIds, 2).map((chunk) =>
    connection.delete(nodes).where(and(ownedNodes(owned.ownerId, owned.treeId), inArray(nodes.id, chunk))),
  );
}

// The stored columns, except text, that differ between two rows.
function changedColumns(before: StoredNode, after: StoredNode): NodeChanges {
  return {
    ...(after.parentId === before.parentId ? {} : { parentId: after.parentId }),
    ...(after.position === before.position ? {} : { position: after.position }),
    ...(after.name === before.name ? {} : { name: after.name }),
    ...(after.wordWeight === before.wordWeight ? {} : { wordWeight: after.wordWeight }),
    ...(after.wordCount === before.wordCount ? {} : { wordCount: after.wordCount }),
    ...(after.done === before.done ? {} : { done: after.done }),
  };
}

const leaf = alias(nodes, "leaf");
const child = alias(nodes, "child");

// Sums Leaf rows in SQL, so concurrent saves cannot leave it stale.
function leafWordSum(owned: Owned): SQL<number> {
  const hasChild = subqueries
    .select({ id: child.id })
    .from(child)
    .where(and(eq(child.treeId, leaf.treeId), eq(child.parentId, leaf.id)));
  const isLeaf = and(
    eq(leaf.treeId, owned.treeId),
    eq(leaf.ownerId, owned.ownerId),
    isNotNull(leaf.parentId),
    notExists(hasChild),
  );
  const leafWords = subqueries.select({ total: totalOf(leaf.wordCount) }).from(leaf).where(isLeaf);
  return sql<number>`case when ${eq(trees.kind, "story")} then ${leafWords} else 0 end`;
}

// Sums the Tree's text in SQL, after every Node row is written.
const textByteSum = (owned: Owned): SQL<number> => textBytesOf(nodes, nodes.text, ownedNodes(owned.ownerId, owned.treeId));

// A Node's stored columns, with its text or an empty one.
const nodeColumns = (text: NodeText) => ({
  id: nodes.id,
  parentId: nodes.parentId,
  position: nodes.position,
  name: nodes.name,
  text,
  wordWeight: nodes.wordWeight,
  wordCount: nodes.wordCount,
  done: nodes.done,
});
const EMPTY_TEXT = sql<string>`''`.as("text");

type Listed = Readonly<{ kind: TreeKind; archived: boolean }>;
type OutlineRow = StoredNode & Readonly<{ treeId: string; formatVersion: number; wordLimit: number | null }>;

const listedTrees = (ownerId: string, wanted: Listed) =>
  and(eq(trees.ownerId, ownerId), eq(trees.kind, wanted.kind), eq(trees.archived, wanted.archived));

function listedOutlines(connection: DrizzleD1Database, ownerId: string, wanted: Listed): Promise<OutlineRow[]> {
  const treeColumns = { treeId: trees.id, formatVersion: trees.formatVersion, wordLimit: trees.wordLimit };
  return connection
    .select({ ...treeColumns, ...nodeColumns(EMPTY_TEXT) })
    .from(nodes)
    .innerJoin(trees, eq(trees.id, nodes.treeId))
    .where(listedTrees(ownerId, wanted));
}

// The listed Trees that core's rule calls Done.
function doneTreeIds(rows: readonly OutlineRow[], wanted: Listed): Set<string> {
  const outlines = new Map<string, StoredTree & { nodes: StoredNode[] }>();
  for (const { treeId, formatVersion, wordLimit, ...node } of rows) {
    const outline = outlines.get(treeId) ?? { ...wanted, id: treeId, formatVersion, wordLimit, nodes: [] };
    outline.nodes.push(node);
    outlines.set(treeId, outline);
  }
  const done = [...outlines.values()].map(readStoredTree).filter(isStoryDone);
  return new Set(done.map((tree) => tree.id));
}

/** The Owner's Trees of one kind, newest first, with Done. */
export async function listTrees(ownerId: string, database: D1Database, wanted: Listed): Promise<TreeSummary[]> {
  const connection = drizzle(database);
  // Separate reads: a batch mixes up joined columns of one name.
  const [roots, outlineRows] = await Promise.all([
    connection
      .select({
        id: trees.id,
        kind: trees.kind,
        rootId: nodes.id,
        name: trees.name,
        text: nodes.text,
        wordCount: trees.wordCount,
        updatedAt: trees.updatedAt,
      })
      .from(trees)
      .innerJoin(nodes, and(eq(nodes.treeId, trees.id), isNull(nodes.parentId)))
      .where(listedTrees(ownerId, wanted))
      .orderBy(desc(trees.updatedAt)),
    // Only a Story can be Done.
    wanted.kind === "story" ? listedOutlines(connection, ownerId, wanted) : [],
  ]);
  const doneIds = doneTreeIds(outlineRows, wanted);
  return roots.map((root) => ({ ...root, isDone: doneIds.has(root.id) }));
}

/** Every Node under the Roots of the Owner's Templates. */
export async function listTemplateBranches(ownerId: string, database: D1Database): Promise<TemplateNode[]> {
  return drizzle(database)
    .select({ templateId: nodes.treeId, nodeId: nodes.id, name: nodes.name, text: nodes.text })
    .from(nodes)
    .innerJoin(trees, eq(trees.id, nodes.treeId))
    .where(and(eq(trees.ownerId, ownerId), eq(trees.kind, "template"), isNotNull(nodes.parentId)))
    .orderBy(desc(trees.updatedAt), asc(trees.id), asc(nodes.parentId), asc(nodes.position));
}

/** How many Trees of one kind the Owner holds. */
export async function countTrees(ownerId: string, database: D1Database, kind: TreeKind): Promise<number> {
  const [row] = await drizzle(database)
    .select({ treeCount: count() })
    .from(trees)
    .where(and(eq(trees.ownerId, ownerId), eq(trees.kind, kind)));
  return row?.treeCount ?? 0;
}

function insertStatements(connection: DrizzleD1Database, ownerId: string, tree: Tree, now: number): Batch {
  const owned = { ownerId, treeId: tree.id };
  return [
    connection.insert(trees).values({
      id: tree.id,
      ownerId,
      kind: tree.kind,
      name: tree.root.name,
      formatVersion: tree.formatVersion,
      wordLimit: tree.wordLimit,
      wordCount: wordCountOf(tree),
      archived: tree.archived,
      createdAt: now,
      updatedAt: now,
    }),
    ...insertNodes(connection, owned, storedNodesOf(tree)),
    connection.update(trees).set({ textBytes: textByteSum(owned) }).where(ownedTree(ownerId, tree.id)),
  ];
}

/** Store a new Tree; names a ceiling it would pass, storing nothing. */
export async function insertTree(
  ownerId: string,
  database: D1Database,
  inserted: Readonly<{ tree: Tree; ceilings: Ceilings; now: number }>,
): Promise<PassedCeiling | undefined> {
  const connection = drizzle(database);
  const batch = insertStatements(connection, ownerId, inserted.tree, inserted.now);
  return batchWithinCeilings(connection, ownerId, batch, inserted.ceilings);
}

async function readTree(ownerId: string, database: D1Database, treeId: string, text: NodeText) {
  const connection = drizzle(database);
  const [treeRows, nodeRows] = await connection.batch([
    connection
      .select({
        id: trees.id,
        kind: trees.kind,
        formatVersion: trees.formatVersion,
        wordLimit: trees.wordLimit,
        archived: trees.archived,
      })
      .from(trees)
      .where(ownedTree(ownerId, treeId)),
    connection
      .select(nodeColumns(text))
      .from(nodes)
      .where(ownedNodes(ownerId, treeId)),
  ]);
  const [tree] = treeRows;
  return tree === undefined ? undefined : readStoredTree({ ...tree, nodes: nodeRows });
}

/** The Owner's whole Tree, or undefined when missing or foreign. */
export function loadTree(ownerId: string, database: D1Database, treeId: string): Promise<Tree | undefined> {
  return readTree(ownerId, database, treeId, nodes.text);
}

/** The Owner's Tree with every text left empty, for applying an Edit. */
export function loadOutline(ownerId: string, database: D1Database, treeId: string): Promise<Tree | undefined> {
  return readTree(ownerId, database, treeId, EMPTY_TEXT);
}

/** Write an outline change; names a ceiling it would pass, writing nothing. */
export async function saveTree(
  ownerId: string,
  database: D1Database,
  change: Readonly<{ before: Tree; after: Tree; ceilings: Ceilings; now: number }>,
): Promise<PassedCeiling | undefined> {
  const connection = drizzle(database);
  const owned = { ownerId, treeId: change.after.id };
  const rowsBefore = new Map(storedNodesOf(change.before).map((row) => [row.id, row]));
  const rowsAfter = storedNodesOf(change.after);
  const afterIds = new Set(rowsAfter.map((row) => row.id));
  const updates = rowsAfter.flatMap((row) => {
    const was = rowsBefore.get(row.id);
    if (was === undefined) {
      return [];
    }
    const columns = changedColumns(was, row);
    const isUnchanged = Object.keys(columns).length === 0;
    return isUnchanged ? [] : [connection.update(nodes).set(columns).where(ownedNode(owned, row.id))];
  });
  // Both totals are summed last, after every Node row is written.
  const batch: Batch = [
    connection
      .update(trees)
      .set({
        name: change.after.root.name,
        wordLimit: change.after.wordLimit,
        archived: change.after.archived,
        updatedAt: change.now,
      })
      .where(ownedTree(ownerId, owned.treeId)),
    ...deleteNodes(connection, owned, [...rowsBefore.keys()].filter((nodeId) => !afterIds.has(nodeId))),
    ...insertNodes(connection, owned, rowsAfter.filter((row) => !rowsBefore.has(row.id))),
    ...updates,
    connection
      .update(trees)
      .set({ wordCount: leafWordSum(owned), textBytes: textByteSum(owned) })
      .where(ownedTree(ownerId, owned.treeId)),
  ];
  return batchWithinCeilings(connection, ownerId, batch, change.ceilings);
}

/** A set-text Edit's new text, and the ceilings it must fit. */
export type TextWrite = Readonly<{
  treeId: string;
  nodeId: string;
  text: string;
  wordCount: number;
  ceilings: Ceilings;
  now: number;
}>;

/** Write one Node's text; names a ceiling it would pass, writing nothing. */
export async function saveText(
  ownerId: string,
  database: D1Database,
  write: TextWrite,
): Promise<PassedCeiling | undefined> {
  const connection = drizzle(database);
  const owned = { ownerId, treeId: write.treeId };
  const batch: Batch = [
    connection
      .update(nodes)
      .set({ text: write.text, wordCount: write.wordCount })
      .where(ownedNode(owned, write.nodeId)),
    connection
      .update(trees)
      .set({ updatedAt: write.now, wordCount: leafWordSum(owned), textBytes: textByteSum(owned) })
      .where(ownedTree(ownerId, write.treeId)),
  ];
  return batchWithinCeilings(connection, ownerId, batch, write.ceilings);
}

/** Delete the Owner's Tree and its Nodes; false when none was theirs. */
export async function deleteTree(ownerId: string, database: D1Database, treeId: string): Promise<boolean> {
  const deleted = await drizzle(database).delete(trees).where(ownedTree(ownerId, treeId)).returning({ id: trees.id });
  return deleted.length > 0;
}
