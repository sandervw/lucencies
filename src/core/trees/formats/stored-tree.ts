// A Tree as rows, and the writer for the current Format version.

import type { Node, Tree, TreeKind } from "../tree";

/** One Node as stored: its values and its place. */
export type StoredNode = Readonly<{
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  text: string;
  wordWeight: number;
  wordCount: number;
  done: boolean;
}>;

/** A Tree as stored: its Format version, its values, and its rows. */
export type StoredTree = Readonly<{
  id: string;
  kind: TreeKind;
  formatVersion: number;
  wordLimit: number | null;
  archived: boolean;
  nodes: readonly StoredNode[];
}>;

/** A Tree's rows in the current Format version, Root first. */
export function storedNodesOf(tree: Tree): StoredNode[] {
  const rowsUnder = (node: Node, parentId: string | null, position: number): StoredNode[] => {
    const { children, ...values } = node;
    return [{ ...values, parentId, position }, ...children.flatMap((child, index) => rowsUnder(child, node.id, index))];
  };
  return rowsUnder(tree.root, null, 0);
}
