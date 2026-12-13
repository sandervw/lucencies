// Tree and Node shapes, Levels, and the caps every Tree obeys.

import * as validation from "zod";

import { countWords } from "./node-text";

/** The two kinds of Tree. */
export const TREE_KINDS = ["template", "story"] as const;

/** Whether a Tree is a Template or a Story. */
export type TreeKind = (typeof TREE_KINDS)[number];

/** Each kind's name as a Writer reads it, one and many. */
export const TREE_KIND_NAMES: Readonly<Record<TreeKind, Readonly<{ one: string; many: string }>>> = {
  template: { one: "Template", many: "Templates" },
  story: { one: "Story", many: "Stories" },
};

/** One element of a Tree; its children are in order. */
export type Node = Readonly<{
  id: string;
  name: string;
  text: string;
  wordWeight: number;
  wordCount: number;
  done: boolean;
  children: readonly Node[];
}>;

/** A Root and all its descendants, owned by one Writer. */
export type Tree = Readonly<{
  id: string;
  kind: TreeKind;
  formatVersion: number;
  wordLimit: number | null;
  archived: boolean;
  root: Node;
}>;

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

/** The highest Word limit a Writer may set on a Story. */
export const WORD_LIMIT_CAP = 10_000_000;

/** The lowest Word weight. */
export const WORD_WEIGHT_MINIMUM = 1;

/** The highest Word weight: a parent's whole Word limit. */
export const WORD_WEIGHT_CAP = 100;

/** A new Node's Word weight. */
export const DEFAULT_WORD_WEIGHT = WORD_WEIGHT_CAP;

/** The name a new Node starts with. */
export const UNTITLED = "Untitled";

/** What a create card makes: a Root, a Leaf, or a Branch. */
export type CreatedType = "root" | "leaf" | "branch";

/** What a Node added to a Tree of this kind starts as. */
export const addedTypeOf = (kind: TreeKind): CreatedType => (kind === "story" ? "leaf" : "branch");

/** The name a create card gives: the typed one, or "New leaf". */
export const createdNameOf = (typedName: string, type: CreatedType): string =>
  typedName.trim() === "" ? `New ${type}` : typedName;

/** A place among a Node's children; past the end means last. */
export const positionSchema = validation.number().int().min(0);

const nodeSchema: validation.ZodType<Node> = validation.strictObject({
  id: validation.string(),
  name: validation.string(),
  text: validation.string(),
  wordWeight: validation.number(),
  wordCount: validation.number(),
  done: validation.boolean(),
  get children() {
    return validation.array(nodeSchema);
  },
});

/** A Tree in a list: its Root's name and text, and Done. */
export const treeSummarySchema = validation.strictObject({
  id: validation.string(),
  kind: validation.enum(TREE_KINDS),
  rootId: validation.string(),
  name: validation.string(),
  text: validation.string(),
  wordCount: validation.number(),
  isDone: validation.boolean(),
  updatedAt: validation.number(),
});

/** One card of the Templates or Stories list. */
export type TreeSummary = validation.infer<typeof treeSummarySchema>;

/** A Template Node on the wire. */
export const templateNodeSchema = validation.strictObject({
  templateId: validation.string(),
  nodeId: validation.string(),
  name: validation.string(),
  text: validation.string(),
});

/** A Template's Root or Branch, as the Shelf offers it. */
export type TemplateNode = validation.infer<typeof templateNodeSchema>;

/** A Tree as the API sends it. */
export const treeSchema: validation.ZodType<Tree> = validation.strictObject({
  id: validation.string(),
  kind: validation.enum(TREE_KINDS),
  formatVersion: validation.number(),
  wordLimit: validation.number().nullable(),
  archived: validation.boolean(),
  root: nodeSchema,
});

/** Where a Tree's Root sits. */
export const rootPlaceOf = (tree: Tree): Place => ({ node: tree.root, parent: undefined, level: 1 });

function placeUnder(place: Place, nodeId: string): Place | undefined {
  if (place.node.id === nodeId) {
    return place;
  }
  for (const child of place.node.children) {
    const found = placeUnder({ node: child, parent: place.node, level: place.level + 1 }, nodeId);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

/** Where a Node sits in a Tree; undefined when absent. */
export function placeOf(tree: Tree, nodeId: string): Place | undefined {
  return placeUnder(rootPlaceOf(tree), nodeId);
}

/** A made or copied Node: its words counted, never Done. */
export function madeNode(parts: Omit<Node, "wordCount" | "done">): Node {
  const { id, name, text, wordWeight, children } = parts;
  return { id, name, text, wordWeight, wordCount: countWords(text), done: false, children };
}

/** A new Node with no text, at the default Word weight. */
export function blankNode(id: string, name: string): Node {
  return madeNode({ id, name, text: "", wordWeight: DEFAULT_WORD_WEIGHT, children: [] });
}

/** A Tree of the current Format version around a Root. */
export function treeAround(id: string, kind: TreeKind, root: Node): Tree {
  return { id, kind, formatVersion: CURRENT_FORMAT_VERSION, wordLimit: null, archived: false, root };
}

/** True for the top Node, which has no parent. */
export function isRoot(place: Place): boolean {
  return place.parent === undefined;
}

/** True for a Node with no children. */
export const isChildless = (node: Node): boolean => node.children.length === 0;

/** True for a Story's Node under the Root with no children. */
export function isLeaf(kind: TreeKind, place: Place): boolean {
  return kind === "story" && !isRoot(place) && isChildless(place.node);
}

/** The Node rebuilt with one descendant changed. */
export function replaceNode(node: Node, replacedId: string, change: (found: Node) => Node): Node {
  if (node.id === replacedId) {
    return change(node);
  }
  return { ...node, children: node.children.map((child) => replaceNode(child, replacedId, change)) };
}

/** True when the Node or a descendant has this ID. */
export function holdsNode(node: Node, nodeId: string): boolean {
  return node.id === nodeId || node.children.some((child) => holdsNode(child, nodeId));
}

/** How many Nodes sit at or under this one. */
export function countNodes(node: Node): number {
  return node.children.reduce((count, child) => count + countNodes(child), 1);
}

function levelsSpanned(node: Node): number {
  return node.children.reduce((deepest, child) => Math.max(deepest, 1 + levelsSpanned(child)), 1);
}

/** True when a Node, with its descendants, stays within the deepest Level. */
export function fitsUnder(kind: TreeKind, parent: Place, node: Node): boolean {
  return parent.level + levelsSpanned(node) <= DEEPEST_LEVEL[kind];
}

/** The parent with a child put in; gaining one clears Done. */
export const withChild = (parent: Node, child: Node, position: number): Node => ({
  ...parent,
  done: false,
  children: parent.children.toSpliced(position, 0, child),
});
