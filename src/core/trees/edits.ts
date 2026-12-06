// The Edits a Writer makes, and the rules each obeys.

import * as validation from "zod";

import {
  GONE,
  LEVEL_REFUSALS,
  NODE_CAP_REFUSAL,
  NO_ROOM_REFUSAL,
  WORD_WEIGHT_REFUSAL,
  refuse,
  textRefusal,
  type Applied,
  type Refusal,
} from "./refusals";
import {
  DEEPEST_LEVEL,
  NODE_CAP,
  TEXT_BYTE_CAPS,
  UNTITLED,
  WORD_LIMIT_CAP,
  blankNode,
  countNodes,
  holdsNode,
  isLeaf,
  isRoot,
  levelsSpanned,
  placeOf,
  positionSchema,
  replaceNode,
  takesWordWeight,
  type Node,
  type Tree,
} from "./tree";
import { checkedName, passesByteCap, wordWeightSchema } from "./node-checks";
import { countWords, formatWords, mayHoldWords } from "./words";

const nodeId = validation.uuid();

/** One change to a Tree, as sent to the API. */
export const editSchema = validation.discriminatedUnion("type", [
  validation.strictObject({ type: validation.literal("add"), parentId: nodeId, nodeId, position: positionSchema.optional() }),
  validation.strictObject({ type: validation.literal("rename"), nodeId, name: validation.string() }),
  validation.strictObject({
    type: validation.literal("move"),
    nodeId,
    parentId: nodeId,
    position: positionSchema,
  }),
  validation.strictObject({ type: validation.literal("remove"), nodeId }),
  validation.strictObject({ type: validation.literal("setText"), nodeId, text: validation.string() }),
  validation.strictObject({ type: validation.literal("setWordWeight"), nodeId, wordWeight: validation.number() }),
  validation.strictObject({ type: validation.literal("setDone"), nodeId, done: validation.boolean() }),
  validation.strictObject({ type: validation.literal("setWordLimit"), wordLimit: validation.number().nullable() }),
  validation.strictObject({ type: validation.literal("archive") }),
  validation.strictObject({ type: validation.literal("restore") }),
]);

/** One change to a Tree, applied by core. */
export type Edit = validation.infer<typeof editSchema>;

type NodeEdit = Extract<Edit, { nodeId: string }>;
type StoryEdit = Exclude<Edit, NodeEdit>;

const withRoot = (tree: Tree, root: Node): Applied => ({ ok: true, tree: { ...tree, root } });

function withoutNode(node: Node, removedId: string): Node {
  const kept = node.children.filter((child) => child.id !== removedId);
  return { ...node, children: kept.map((child) => withoutNode(child, removedId)) };
}

// A Node that gains a child loses its Done tick.
const withChild = (parent: Node, child: Node, position: number): Node => ({
  ...parent,
  done: false,
  children: parent.children.toSpliced(position, 0, child),
});

function add(tree: Tree, edit: Extract<Edit, { type: "add" }>): Applied | Refusal {
  const parent = placeOf(tree, edit.parentId);
  if (parent === undefined) {
    return refuse(GONE);
  }
  if (placeOf(tree, edit.nodeId) !== undefined) {
    return refuse("That node is already in the tree.");
  }
  if (countNodes(tree.root) >= NODE_CAP) {
    return refuse(NODE_CAP_REFUSAL);
  }
  if (parent.level >= DEEPEST_LEVEL[tree.kind]) {
    return refuse(LEVEL_REFUSALS[tree.kind]);
  }
  const added = blankNode(edit.nodeId, UNTITLED);
  return withRoot(
    tree,
    replaceNode(tree.root, edit.parentId, (found) => withChild(found, added, edit.position ?? found.children.length)),
  );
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
  if (isRoot(moved)) {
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
  const lifted = withoutNode(tree.root, edit.nodeId);
  return withRoot(
    tree,
    replaceNode(lifted, edit.parentId, (found) => withChild(found, moved.node, edit.position)),
  );
}

function remove(tree: Tree, edit: Extract<Edit, { type: "remove" }>): Applied | Refusal {
  if (tree.root.id === edit.nodeId) {
    return refuse("The root cannot be removed.");
  }
  return withRoot(tree, withoutNode(tree.root, edit.nodeId));
}

function setText(tree: Tree, edit: Extract<Edit, { type: "setText" }>): Applied | Refusal {
  const byteCap = TEXT_BYTE_CAPS[tree.kind];
  if (passesByteCap(edit.text, byteCap)) {
    return refuse(textRefusal(byteCap));
  }
  const wordCount = countWords(edit.text);
  const wordsBefore = placeOf(tree, edit.nodeId)?.node.wordCount ?? 0;
  if (!mayHoldWords(tree, edit.nodeId, wordsBefore, wordCount)) {
    return refuse(NO_ROOM_REFUSAL);
  }
  return withRoot(tree, replaceNode(tree.root, edit.nodeId, (found) => ({ ...found, text: edit.text, wordCount })));
}

function setWordWeight(tree: Tree, edit: Extract<Edit, { type: "setWordWeight" }>): Applied | Refusal {
  const place = placeOf(tree, edit.nodeId);
  if (place === undefined || !takesWordWeight(tree.kind, place)) {
    return refuse("A word weight is set only on a Template's branches.");
  }
  const { wordWeight } = edit;
  if (!wordWeightSchema.safeParse(wordWeight).success) {
    return refuse(WORD_WEIGHT_REFUSAL);
  }
  return withRoot(tree, replaceNode(tree.root, edit.nodeId, (found) => ({ ...found, wordWeight })));
}

function setDone(tree: Tree, edit: Extract<Edit, { type: "setDone" }>): Applied | Refusal {
  const place = placeOf(tree, edit.nodeId);
  if (place === undefined || !isLeaf(tree.kind, place)) {
    return refuse("Only a Story's leaf can be ticked done.");
  }
  return withRoot(tree, replaceNode(tree.root, edit.nodeId, (found) => ({ ...found, done: edit.done })));
}

function setWordLimit(story: Tree, wordLimit: number | null): Applied | Refusal {
  const isAllowed = wordLimit === null || (Number.isInteger(wordLimit) && wordLimit >= 1 && wordLimit <= WORD_LIMIT_CAP);
  if (!isAllowed) {
    return refuse(`A word limit is a whole number from 1 to ${formatWords(WORD_LIMIT_CAP)}.`);
  }
  return { ok: true, tree: { ...story, wordLimit } };
}

function applyToNode(tree: Tree, edit: NodeEdit): Applied | Refusal {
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
    case "setDone":
      return setDone(tree, edit);
  }
}

function applyToStory(tree: Tree, edit: StoryEdit): Applied | Refusal {
  if (tree.kind !== "story") {
    return refuse("Only a Story has a word limit and an archive.");
  }
  switch (edit.type) {
    case "setWordLimit":
      return setWordLimit(tree, edit.wordLimit);
    case "archive":
      return { ok: true, tree: { ...tree, archived: true } };
    case "restore":
      return { ok: true, tree: { ...tree, archived: false } };
  }
}

/** How a Story moves between the Stories list and the Archive. */
export type ArchiveMove = Extract<StoryEdit["type"], "archive" | "restore">;

/** The move open to a Tree; a Template has none. */
export function archiveMoveOf(tree: Tree): ArchiveMove | undefined {
  if (tree.kind !== "story") return undefined;
  return tree.archived ? "restore" : "archive";
}

/** Apply one Edit; the Tree is never changed in place. */
export function applyEdit(tree: Tree, edit: Edit): Applied | Refusal {
  if (!("nodeId" in edit)) {
    return applyToStory(tree, edit);
  }
  if (edit.type !== "add" && placeOf(tree, edit.nodeId) === undefined) {
    return refuse(GONE);
  }
  return applyToNode(tree, edit);
}
