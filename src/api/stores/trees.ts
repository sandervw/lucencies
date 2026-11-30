// Trees and their Nodes in D1; every function takes the Owner first.
// A given Word allowance guards a write's batch in SQL.

import { and, asc, count, desc, eq, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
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
import { batchWithinAllowance, type Batch } from "./word-allowance";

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
  ];
}

/** Store a new Tree; false, storing nothing, past a given allowance. */
export async function insertTree(
  ownerId: string,
  database: D1Database,
  inserted: Readonly<{ tree: Tree; wordAllowance: number | undefined; now: number }>,
): Promise<boolean> {
  const connection = drizzle(database);
  const batch = insertStatements(connection, ownerId, inserted.tree, inserted.now);
  return batchWithinAllowance(connection, ownerId, batch, inserted.wordAllowance);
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

/** Write how an outline changed; false, writing nothing, past the allowance. */
export async function saveTree(
  ownerId: string,
  database: D1Database,
  change: Readonly<{ before: Tree; after: Tree; wordAllowance: number | undefined; now: number }>,
): Promise<boolean> {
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
    connection.update(trees).set({ wordCount: leafWordSum(owned) }).where(ownedTree(ownerId, owned.treeId)),
  ];
  return batchWithinAllowance(connection, ownerId, batch, change.wordAllowance);
}

/** A set-text Edit's new text, and the allowance it must fit. */
export type TextWrite = Readonly<{
  treeId: string;
  nodeId: string;
  text: string;
  wordCount: number;
  wordAllowance: number | undefined;
  now: number;
}>;

/** Write one Node's text; false, writing nothing, past the allowance. */
export async function saveText(ownerId: string, database: D1Database, write: TextWrite): Promise<boolean> {
  const connection = drizzle(database);
  const owned = { ownerId, treeId: write.treeId };
  const batch: Batch = [
    connection
      .update(nodes)
      .set({ text: write.text, wordCount: write.wordCount })
      .where(ownedNode(owned, write.nodeId)),
    connection
      .update(trees)
      .set({ updatedAt: write.now, wordCount: leafWordSum(owned) })
      .where(ownedTree(ownerId, write.treeId)),
  ];
  return batchWithinAllowance(connection, ownerId, batch, write.wordAllowance);
}

/** Delete the Owner's Tree and its Nodes; false when none was theirs. */
export async function deleteTree(ownerId: string, database: D1Database, treeId: string): Promise<boolean> {
  const deleted = await drizzle(database).delete(trees).where(ownedTree(ownerId, treeId)).returning({ id: trees.id });
  return deleted.length > 0;
}
