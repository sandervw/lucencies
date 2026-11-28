// Trees and their Nodes in D1; every function takes the Owner first.

import { and, count, desc, eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

import {
  readStoredTree,
  storedNodesOf,
  type Edit,
  type StoredNode,
  type Tree,
  type TreeKind,
  type TreeSummary,
} from "../../core/trees/index";
import { nodes, trees } from "../../db/schema";

type Statement = BatchItem<"sqlite">;
type NodeText = typeof nodes.text | SQL.Aliased<string>;

const ownedTree = (ownerId: string, treeId: string) => and(eq(trees.ownerId, ownerId), eq(trees.id, treeId));
const ownedNodes = (ownerId: string, treeId: string) => and(eq(nodes.ownerId, ownerId), eq(nodes.treeId, treeId));
const ownedNode = (ownerId: string, treeId: string, nodeId: string) =>
  and(ownedNodes(ownerId, treeId), eq(nodes.id, nodeId));

/** The Owner's Trees of one kind, newest first; Roots only. */
export async function listTrees(
  ownerId: string,
  database: D1Database,
  wanted: Readonly<{ kind: TreeKind; archived: boolean }>,
): Promise<TreeSummary[]> {
  return drizzle(database)
    .select({ id: trees.id, kind: trees.kind, name: trees.name, updatedAt: trees.updatedAt })
    .from(trees)
    .where(and(eq(trees.ownerId, ownerId), eq(trees.kind, wanted.kind), eq(trees.archived, wanted.archived)))
    .orderBy(desc(trees.updatedAt));
}

/** How many Trees of one kind the Owner holds. */
export async function countTrees(ownerId: string, database: D1Database, kind: TreeKind): Promise<number> {
  const [row] = await drizzle(database)
    .select({ treeCount: count() })
    .from(trees)
    .where(and(eq(trees.ownerId, ownerId), eq(trees.kind, kind)));
  return row?.treeCount ?? 0;
}

/** Store a new Tree and its Nodes for the Owner. */
export async function insertTree(ownerId: string, database: D1Database, tree: Tree, now: number): Promise<void> {
  const connection = drizzle(database);
  const rows = storedNodesOf(tree).map((row) => ({ ...row, treeId: tree.id, ownerId }));
  await connection.batch([
    connection.insert(trees).values({
      id: tree.id,
      ownerId,
      kind: tree.kind,
      name: tree.root.name,
      formatVersion: tree.formatVersion,
      createdAt: now,
      updatedAt: now,
    }),
    connection.insert(nodes).values(rows),
  ]);
}

async function readTree(ownerId: string, database: D1Database, treeId: string, text: NodeText) {
  const connection = drizzle(database);
  const [treeRows, nodeRows] = await connection.batch([
    connection
      .select({ id: trees.id, kind: trees.kind, formatVersion: trees.formatVersion })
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

// The write an Edit needs beyond moving rows to new places.
function editStatement(
  connection: DrizzleD1Database,
  owned: Readonly<{ ownerId: string; treeId: string }>,
  edit: Edit,
  row: StoredNode | undefined,
): Statement | undefined {
  const target = ownedNode(owned.ownerId, owned.treeId, edit.nodeId);
  if (edit.type === "remove") {
    return connection.delete(nodes).where(target);
  }
  if (row === undefined) {
    throw new Error(`Edit ${edit.type} left no node ${edit.nodeId} in tree ${owned.treeId}`);
  }
  switch (edit.type) {
    case "add":
      return connection.insert(nodes).values({ ...row, ...owned });
    case "rename":
      return connection.update(nodes).set({ name: row.name }).where(target);
    case "setText":
      return connection.update(nodes).set({ text: row.text }).where(target);
    case "setWordWeight":
      return connection.update(nodes).set({ wordWeight: row.wordWeight }).where(target);
    case "move":
      return undefined;
  }
}

/** Write what one applied Edit changed, in a single batch. */
export async function saveEdit(
  ownerId: string,
  database: D1Database,
  change: Readonly<{ before: Tree; after: Tree; edit: Edit; now: number }>,
): Promise<void> {
  const connection = drizzle(database);
  const owned = { ownerId, treeId: change.after.id };
  const placesBefore = new Map(storedNodesOf(change.before).map((row) => [row.id, row]));
  const rows = storedNodesOf(change.after);
  const hasNewPlace = (row: StoredNode): boolean => {
    const was = placesBefore.get(row.id);
    return was !== undefined && (was.parentId !== row.parentId || was.position !== row.position);
  };
  const placeStatements = rows.filter(hasNewPlace).map((row) =>
    connection
      .update(nodes)
      .set({ parentId: row.parentId, position: row.position })
      .where(ownedNode(ownerId, owned.treeId, row.id)),
  );
  const editRow = rows.find((row) => row.id === change.edit.nodeId);
  const edited = editStatement(connection, owned, change.edit, editRow);
  await connection.batch([
    connection
      .update(trees)
      .set({ name: change.after.root.name, updatedAt: change.now })
      .where(ownedTree(ownerId, owned.treeId)),
    ...placeStatements,
    ...(edited === undefined ? [] : [edited]),
  ]);
}

/** Delete the Owner's Tree and its Nodes; false when none was theirs. */
export async function deleteTree(ownerId: string, database: D1Database, treeId: string): Promise<boolean> {
  const deleted = await drizzle(database).delete(trees).where(ownedTree(ownerId, treeId)).returning({ id: trees.id });
  return deleted.length > 0;
}
