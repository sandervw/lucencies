// Tree and Node shapes, Levels, and the caps every Tree obeys.

import * as validation from "zod";

/** The two kinds of Tree. */
export const TREE_KINDS = ["template", "story"] as const;

/** Whether a Tree is a Template or a Story. */
export type TreeKind = (typeof TREE_KINDS)[number];

/** One element of a Tree; its children are in order. */
export type Node = Readonly<{
  id: string;
  name: string;
  text: string;
  wordWeight: number;
  children: readonly Node[];
}>;

/** A Root and all its descendants, owned by one Writer. */
export type Tree = Readonly<{ id: string; kind: TreeKind; formatVersion: number; root: Node }>;

/** A Node, its parent, and its Level; the Root is level 1. */
export type Place = Readonly<{ node: Node; parent: Node | undefined; level: number }>;

/** The Format version every writer writes. */
export const CURRENT_FORMAT_VERSION = 1;

/** The deepest Level a Tree of each kind may reach. */
export const DEEPEST_LEVEL: Readonly<Record<TreeKind, number>> = { template: 5, story: 6 };

/** The most Nodes one Tree may hold. */
export const NODE_CAP = 500;

/** The most characters a Node's name may have. */
export const NAME_LENGTH_CAP = 120;

/** The most bytes a Node's text may take, by kind of Tree. */
export const TEXT_BYTE_CAPS: Readonly<Record<TreeKind, number>> = { template: 4 * 1024, story: 100 * 1024 };

/** A new Node's Word weight. */
export const DEFAULT_WORD_WEIGHT = 100;

/** The name a new Node starts with. */
export const UNTITLED = "Untitled";

const nodeSchema: validation.ZodType<Node> = validation.strictObject({
  id: validation.string(),
  name: validation.string(),
  text: validation.string(),
  wordWeight: validation.number(),
  get children() {
    return validation.array(nodeSchema);
  },
});

/** A Tree in a list: its Root's name, never its Nodes. */
export const treeSummarySchema = validation.strictObject({
  id: validation.string(),
  kind: validation.enum(TREE_KINDS),
  name: validation.string(),
  updatedAt: validation.number(),
});

/** One row of the Templates or Stories list. */
export type TreeSummary = validation.infer<typeof treeSummarySchema>;

/** A Tree as the API sends it. */
export const treeSchema: validation.ZodType<Tree> = validation.strictObject({
  id: validation.string(),
  kind: validation.enum(TREE_KINDS),
  formatVersion: validation.number(),
  root: nodeSchema,
});

function placeUnder(node: Node, parent: Node | undefined, level: number, nodeId: string): Place | undefined {
  if (node.id === nodeId) {
    return { node, parent, level };
  }
  for (const child of node.children) {
    const found = placeUnder(child, node, level + 1, nodeId);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

/** Where a Node sits in a Tree; undefined when absent. */
export function placeOf(tree: Tree, nodeId: string): Place | undefined {
  return placeUnder(tree.root, undefined, 1, nodeId);
}

/** True when the Node or a descendant has this ID. */
export function holdsNode(node: Node, nodeId: string): boolean {
  return node.id === nodeId || node.children.some((child) => holdsNode(child, nodeId));
}

/** How many Nodes sit at or under this one. */
export function countNodes(node: Node): number {
  return node.children.reduce((count, child) => count + countNodes(child), 1);
}

/** How many Levels this Node and its descendants span. */
export function levelsSpanned(node: Node): number {
  return node.children.reduce((deepest, child) => Math.max(deepest, 1 + levelsSpanned(child)), 1);
}
