// Trees and their Nodes in D1; every function takes the Owner first.
// Writes that add Story words check the Word allowance in SQL.

import { and, asc, count, desc, eq, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

import {
  readStoredTree,
  storedNodesOf,
  wordCountOf,
  type StoredNode,
  type TemplateBranch,
  type Tree,
  type TreeKind,
  type TreeSummary,
} from "../../core/trees/index";
import { nodes, trees } from "../../db/schema";

type Statement = BatchItem<"sqlite">;
type NodeText = typeof nodes.text | SQL.Aliased<string>;
type Owned = Readonly<{ ownerId: string; treeId: string }>;
type NodeChanges = Partial<Omit<StoredNode, "id">>;

// D1 binds at most 100 parameters in one statement.
const BOUND_PARAMETER_CAP = 99;

const ownedTree = (ownerId: string, treeId: string) => and(eq(trees.ownerId, ownerId), eq(trees.id, treeId));
const ownedNodes = (ownerId: string, treeId: string) => and(eq(nodes.ownerId, ownerId), eq(nodes.treeId, treeId));
const ownedNode = (owned: Owned, nodeId: string) => and(ownedNodes(owned.ownerId, owned.treeId), eq(nodes.id, nodeId));

function chunked<Item>(items: readonly Item[], size: number): Item[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

// Parents come before children, so each chunk's parents already exist.
function insertNodes(connection: DrizzleD1Database, owned: Owned, rows: readonly StoredNode[]): Statement[] {
  const values = rows.map((row) => ({ ...row, ...owned }));
  const [first] = values;
  if (first === undefined) {
    return [];
  }
  const rowsPerStatement = Math.floor(BOUND_PARAMETER_CAP / Object.keys(first).length);
  return chunked(values, rowsPerStatement).map((chunk) => connection.insert(nodes).values(chunk));
}

// Two parameters name the Owner and Tree; the rest name Nodes.
function deleteNodes(connection: DrizzleD1Database, owned: Owned, nodeIds: readonly string[]): Statement[] {
  return chunked(nodeIds, BOUND_PARAMETER_CAP - 2).map((chunk) =>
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

// Sums Leaf rows in SQL, so concurrent saves cannot leave it stale.
function leafWordSum(owned: Owned): SQL<number> {
  return sql<number>`case when ${trees.kind} = 'story' then (
    select coalesce(sum(leaf.word_count), 0) from nodes leaf
    where leaf.tree_id = ${owned.treeId} and leaf.owner_id = ${owned.ownerId} and leaf.parent_id is not null
      and not exists (select 1 from nodes child where child.tree_id = leaf.tree_id and child.parent_id = leaf.id)
  ) else 0 end`;
}

// The Owner's Word total, read inside the statement that needs it.
function storyWordTotal(ownerId: string): SQL<number> {
  return sql<number>`(select coalesce(sum(story.word_count), 0) from trees story
    where story.owner_id = ${ownerId} and story.kind = 'story')`;
}

/** The Owner's Trees of one kind, newest first; Roots only. */
export async function listTrees(
  ownerId: string,
  database: D1Database,
  wanted: Readonly<{ kind: TreeKind; archived: boolean }>,
): Promise<TreeSummary[]> {
  return drizzle(database)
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
    .where(and(eq(trees.ownerId, ownerId), eq(trees.kind, wanted.kind), eq(trees.archived, wanted.archived)))
    .orderBy(desc(trees.updatedAt));
}

/** Every Node under the Roots of the Owner's Templates. */
export async function listTemplateBranches(ownerId: string, database: D1Database): Promise<TemplateBranch[]> {
  return drizzle(database)
    .select({ id: nodes.id, templateId: nodes.treeId, name: nodes.name, text: nodes.text })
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

function insertStatements(connection: DrizzleD1Database, ownerId: string, tree: Tree, now: number) {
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
  ] as const;
}

/** Store a new Tree and its Nodes for the Owner. */
export async function insertTree(ownerId: string, database: D1Database, tree: Tree, now: number): Promise<void> {
  const connection = drizzle(database);
  await connection.batch(insertStatements(connection, ownerId, tree, now));
}

/** Store an imported Story; false, storing nothing, past the allowance. */
export async function insertImportedStory(
  ownerId: string,
  database: D1Database,
  imported: Readonly<{ story: Tree; wordAllowance: number; now: number }>,
): Promise<boolean> {
  const { story, wordAllowance, now } = imported;
  if (wordCountOf(story) === 0) {
    await insertTree(ownerId, database, story, now);
    return true;
  }
  const connection = drizzle(database);
  // One transaction: no reader sees a Story the last statement removes.
  const overAllowance = sql`${storyWordTotal(ownerId)} > ${wordAllowance}`;
  const results = await connection.batch([
    ...insertStatements(connection, ownerId, story, now),
    connection
      .delete(trees)
      .where(and(ownedTree(ownerId, story.id), overAllowance))
      .returning({ id: trees.id }),
  ]);
  const removed = results.at(-1);
  return Array.isArray(removed) && removed.length === 0;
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
      .select({
        id: nodes.id,
        parentId: nodes.parentId,
        position: nodes.position,
        name: nodes.name,
        text,
        wordWeight: nodes.wordWeight,
        wordCount: nodes.wordCount,
        done: nodes.done,
      })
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
  return readTree(ownerId, database, treeId, sql<string>`''`.as("text"));
}

/** Write how an outline changed; text only for new Nodes. */
export async function saveTree(
  ownerId: string,
  database: D1Database,
  change: Readonly<{ before: Tree; after: Tree; now: number }>,
): Promise<void> {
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
  // The Word count is summed last, after every Node row is written.
  await connection.batch([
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
    connection.update(trees).set({ wordCount: leafWordSum(owned) }).where(ownedTree(ownerId, owned.treeId)),
  ]);
}

/** A set-text Edit's new text, and the allowance rising words must fit. */
export type TextWrite = Readonly<{
  treeId: string;
  nodeId: string;
  text: string;
  wordCount: number;
  wordsRise: boolean;
  wordAllowance: number;
  now: number;
}>;

/** Write one Node's text; false, writing nothing, past the allowance. */
export async function saveText(ownerId: string, database: D1Database, write: TextWrite): Promise<boolean> {
  const connection = drizzle(database);
  const owned = { ownerId, treeId: write.treeId };
  // Lowering or keeping the count passes, even over the allowance.
  const keepsCount = sql`${write.wordCount} <= ${nodes.wordCount}`;
  const fitsAllowance = sql`${storyWordTotal(ownerId)} - ${nodes.wordCount} + ${write.wordCount} <= ${write.wordAllowance}`;
  const allowanceCondition = write.wordsRise ? or(keepsCount, fitsAllowance) : undefined;
  const [written] = await connection.batch([
    connection
      .update(nodes)
      .set({ text: write.text, wordCount: write.wordCount })
      .where(and(ownedNode(owned, write.nodeId), allowanceCondition))
      .returning({ id: nodes.id }),
    connection
      .update(trees)
      .set({ updatedAt: write.now, wordCount: leafWordSum(owned) })
      .where(ownedTree(ownerId, write.treeId)),
  ]);
  return written.length > 0;
}

/** Delete the Owner's Tree and its Nodes; false when none was theirs. */
export async function deleteTree(ownerId: string, database: D1Database, treeId: string): Promise<boolean> {
  const deleted = await drizzle(database).delete(trees).where(ownedTree(ownerId, treeId)).returning({ id: trees.id });
  return deleted.length > 0;
}
