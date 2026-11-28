// Format version 1: one row per Node, ordered by position.

import { CURRENT_FORMAT_VERSION, countNodes, type Node, type Tree } from "../tree";
import type { StoredNode, StoredTree } from "./stored-tree";

/** Read version 1 rows into the current Tree. */
export function readVersion1(stored: StoredTree): Tree {
  const rowsByParent = new Map<string | null, StoredNode[]>();
  for (const row of stored.nodes) {
    rowsByParent.set(row.parentId, [...(rowsByParent.get(row.parentId) ?? []), row]);
  }
  const build = (row: StoredNode): Node => ({
    id: row.id,
    name: row.name,
    text: row.text,
    wordWeight: row.wordWeight,
    children: (rowsByParent.get(row.id) ?? []).toSorted((first, second) => first.position - second.position).map(build),
  });
  const [rootRow, ...otherRoots] = rowsByParent.get(null) ?? [];
  if (rootRow === undefined || otherRoots.length > 0) {
    throw new Error(`Tree ${stored.id} has ${otherRoots.length + (rootRow === undefined ? 0 : 1)} roots, not one`);
  }
  const root = build(rootRow);
  if (countNodes(root) !== stored.nodes.length) {
    throw new Error(`Tree ${stored.id} stores nodes its root does not reach`);
  }
  return { id: stored.id, kind: stored.kind, formatVersion: CURRENT_FORMAT_VERSION, root };
}
