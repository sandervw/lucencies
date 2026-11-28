// A Tree as rows, and the writer for the current Format version.

import type { Tree, TreeKind } from "../tree";

/** One Node as stored: its values and its place. */
export type StoredNode = Readonly<{
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  text: string;
  wordWeight: number;
}>;

/** A Tree as stored: its Format version and its rows. */
export type StoredTree = Readonly<{ id: string; kind: TreeKind; formatVersion: number; nodes: readonly StoredNode[] }>;

/** A Tree's rows in the current Format version, Root first. */
export function storedNodesOf(tree: Tree): StoredNode[] {
  const rowsUnder = (node: Tree["root"], parentId: string | null, position: number): StoredNode[] => [
    { id: node.id, parentId, position, name: node.name, text: node.text, wordWeight: node.wordWeight },
    ...node.children.flatMap((child, index) => rowsUnder(child, node.id, index)),
  ];
  return rowsUnder(tree.root, null, 0);
}
