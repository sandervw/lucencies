// The Edits a Writer makes, and the rules each obeys.

import * as validation from "zod";

import {
  CURRENT_FORMAT_VERSION,
  DEEPEST_LEVEL,
  DEFAULT_WORD_WEIGHT,
  NAME_LENGTH_CAP,
  NODE_CAP,
  TEXT_BYTE_CAPS,
  UNTITLED,
  countNodes,
  holdsNode,
  levelsSpanned,
  placeOf,
  type Node,
  type Tree,
  type TreeKind,
} from "./tree";

const nodeId = validation.uuid();

/** One change to a Tree, as sent to the API. */
export const editSchema = validation.discriminatedUnion("type", [
  validation.strictObject({ type: validation.literal("add"), parentId: nodeId, nodeId }),
  validation.strictObject({ type: validation.literal("rename"), nodeId, name: validation.string() }),
  validation.strictObject({
    type: validation.literal("move"),
    nodeId,
    parentId: nodeId,
    position: validation.number().int().min(0),
  }),
  validation.strictObject({ type: validation.literal("remove"), nodeId }),
  validation.strictObject({ type: validation.literal("setText"), nodeId, text: validation.string() }),
  validation.strictObject({ type: validation.literal("setWordWeight"), nodeId, wordWeight: validation.number() }),
]);

/** One change to a Tree, applied by core. */
export type Edit = validation.infer<typeof editSchema>;

/** Core's answer to an Edit that breaks a rule. */
export type Refusal = Readonly<{ ok: false; reason: string }>;

/** The new Tree an allowed Edit makes. */
export type Applied = Readonly<{ ok: true; tree: Tree }>;

const GONE = "That node is no longer in the tree.";
const LEVEL_REFUSALS: Readonly<Record<TreeKind, string>> = {
  template: "A Template goes down to five levels.",
  story: "A Story goes down to six levels.",
};

const refuse = (reason: string): Refusal => ({ ok: false, reason });
const withRoot = (tree: Tree, root: Node): Applied => ({ ok: true, tree: { ...tree, root } });

function replaceNode(node: Node, replacedId: string, change: (found: Node) => Node): Node {
  if (node.id === replacedId) {
    return change(node);
  }
  return { ...node, children: node.children.map((child) => replaceNode(child, replacedId, change)) };
}

function withoutNode(node: Node, removedId: string): Node {
  const kept = node.children.filter((child) => child.id !== removedId);
  return { ...node, children: kept.map((child) => withoutNode(child, removedId)) };
}

// A trimmed name, or the Refusal for an empty or long one.
function checkedName(name: string): string | Refusal {
  const trimmed = name.trim();
  const isAllowed = trimmed.length >= 1 && trimmed.length <= NAME_LENGTH_CAP;
  return isAllowed ? trimmed : refuse(`A name has 1 to ${NAME_LENGTH_CAP} characters.`);
}

function add(tree: Tree, edit: Extract<Edit, { type: "add" }>): Applied | Refusal {
  const parent = placeOf(tree, edit.parentId);
  if (parent === undefined) {
    return refuse(GONE);
  }
  if (placeOf(tree, edit.nodeId) !== undefined) {
    return refuse("That node is already in the tree.");
  }
  if (countNodes(tree.root) >= NODE_CAP) {
    return refuse(`A tree holds at most ${NODE_CAP} nodes.`);
  }
  if (parent.level >= DEEPEST_LEVEL[tree.kind]) {
    return refuse(LEVEL_REFUSALS[tree.kind]);
  }
  const added: Node = { id: edit.nodeId, name: UNTITLED, text: "", wordWeight: DEFAULT_WORD_WEIGHT, children: [] };
  const root = replaceNode(tree.root, edit.parentId, (found) => ({ ...found, children: [...found.children, added] }));
  return withRoot(tree, root);
}

function rename(tree: Tree, edit: Extract<Edit, { type: "rename" }>): Applied | Refusal {
  const name = checkedName(edit.name);
  if (typeof name !== "string") {
    return name;
  }
  return withRoot(tree, replaceNode(tree.root, edit.nodeId, (found) => ({ ...found, name })));
}

function move(tree: Tree, edit: Extract<Edit, { type: "move" }>): Applied | Refusal {
  const moved = placeOf(tree, edit.nodeId);
  if (moved === undefined) {
    return refuse(GONE);
  }
  if (moved.parent === undefined) {
    return refuse("The root cannot move.");
  }
  if (holdsNode(moved.node, edit.parentId)) {
    return refuse("A node cannot move inside itself.");
  }
  const target = placeOf(tree, edit.parentId);
  if (target === undefined) {
    return refuse(GONE);
  }
  if (target.level + levelsSpanned(moved.node) > DEEPEST_LEVEL[tree.kind]) {
    return refuse(LEVEL_REFUSALS[tree.kind]);
  }
  // A position past the end lands the Node last.
  const place = (found: Node): Node => ({ ...found, children: found.children.toSpliced(edit.position, 0, moved.node) });
  return withRoot(tree, replaceNode(withoutNode(tree.root, edit.nodeId), edit.parentId, place));
}

function remove(tree: Tree, edit: Extract<Edit, { type: "remove" }>): Applied | Refusal {
  if (tree.root.id === edit.nodeId) {
    return refuse("The root cannot be removed.");
  }
  return withRoot(tree, withoutNode(tree.root, edit.nodeId));
}

function setText(tree: Tree, edit: Extract<Edit, { type: "setText" }>): Applied | Refusal {
  const byteCap = TEXT_BYTE_CAPS[tree.kind];
  if (new TextEncoder().encode(edit.text).length > byteCap) {
    return refuse(`A node's text holds at most ${byteCap / 1024} KB here.`);
  }
  return withRoot(tree, replaceNode(tree.root, edit.nodeId, (found) => ({ ...found, text: edit.text })));
}

function setWordWeight(tree: Tree, edit: Extract<Edit, { type: "setWordWeight" }>): Applied | Refusal {
  const { wordWeight } = edit;
  const isAllowed = Number.isInteger(wordWeight) && wordWeight >= 1 && wordWeight <= 100;
  if (!isAllowed) {
    return refuse("A word weight is a whole number from 1 to 100.");
  }
  return withRoot(tree, replaceNode(tree.root, edit.nodeId, (found) => ({ ...found, wordWeight })));
}

function applyKnown(tree: Tree, edit: Edit): Applied | Refusal {
  switch (edit.type) {
    case "add":
      return add(tree, edit);
    case "rename":
      return rename(tree, edit);
    case "move":
      return move(tree, edit);
    case "remove":
      return remove(tree, edit);
    case "setText":
      return setText(tree, edit);
    case "setWordWeight":
      return setWordWeight(tree, edit);
  }
}

/** Apply one Edit; the Tree is never changed in place. */
export function applyEdit(tree: Tree, edit: Edit): Applied | Refusal {
  if (placeOf(tree, edit.nodeId) === undefined && edit.type !== "add") {
    return refuse(GONE);
  }
  return applyKnown(tree, edit);
}

/** What a Writer sends to start a Template. */
export const newTreeSchema = validation.strictObject({ kind: validation.literal("template"), name: validation.string() });

/** The IDs, kind, and name a new Tree starts with. */
export type TreeStart = Readonly<{ treeId: string; rootId: string; kind: TreeKind; name: string }>;

/** A new Tree holding only its Root, or a Refusal. */
export function startTree(start: TreeStart): Applied | Refusal {
  const name = checkedName(start.name);
  if (typeof name !== "string") {
    return name;
  }
  const root: Node = { id: start.rootId, name, text: "", wordWeight: DEFAULT_WORD_WEIGHT, children: [] };
  return { ok: true, tree: { id: start.treeId, kind: start.kind, formatVersion: CURRENT_FORMAT_VERSION, root } };
}
