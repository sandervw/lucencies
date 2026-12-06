// How a Tree starts: blank, or as a copy of a Template.

import * as validation from "zod";

import {
  GONE,
  LEVEL_REFUSALS,
  NODE_CAP_REFUSAL,
  refuse,
  type Applied,
  type NextId,
  type Refusal,
} from "./refusals";
import { checkedName } from "./node-checks";
import {
  DEEPEST_LEVEL,
  NODE_CAP,
  TREE_KINDS,
  UNTITLED,
  blankNode,
  countNodes,
  levelsSpanned,
  placeOf,
  positionSchema,
  replaceNode,
  treeAround,
  type Node,
  type Tree,
  type TreeKind,
} from "./tree";
import { countWords } from "./words";

/** What a Writer sends to start a Tree. */
export const newTreeSchema = validation.discriminatedUnion("from", [
  validation.strictObject({
    from: validation.literal("blank"),
    kind: validation.enum(TREE_KINDS),
    name: validation.string(),
  }),
  validation.strictObject({ from: validation.literal("template"), templateId: validation.uuid() }),
  validation.strictObject({
    from: validation.literal("file"),
    kind: validation.enum(TREE_KINDS),
    fileName: validation.string(),
    text: validation.string(),
  }),
]);

/** A blank Tree, a Template copy, or an imported file. */
export type NewTree = validation.infer<typeof newTreeSchema>;

/** The kind of Tree a start makes; a copy is a Story. */
export function kindMadeBy(newTree: NewTree): TreeKind {
  return newTree.from === "template" ? "story" : newTree.kind;
}

/** What a Writer sends to Add from Template. */
export const templateAddSchema = validation.strictObject({
  parentId: validation.uuid(),
  templateId: validation.uuid(),
  templateNodeId: validation.uuid(),
  /** The copy's place among the children; left out, it goes last. */
  position: positionSchema.optional(),
});

/** The Node to copy under, and the Template Node to copy. */
export type TemplateAdd = validation.infer<typeof templateAddSchema>;

/** A new Tree holding only its Root, or a Refusal. */
export function startTree(start: Readonly<{ kind: TreeKind; name: string }>, nextId: NextId): Applied | Refusal {
  const name = checkedName(start.name);
  if (typeof name !== "string") {
    return name;
  }
  return { ok: true, tree: treeAround(nextId(), start.kind, blankNode(nextId(), name)) };
}

// A Template saved before Stories holds no counts, so count again.
function copyWithBlankLeaves(node: Node, nextId: NextId): Node {
  const copies = node.children.map((child) => copyWithBlankLeaves(child, nextId));
  return {
    id: nextId(),
    name: node.name,
    text: node.text,
    wordWeight: node.wordWeight,
    wordCount: countWords(node.text),
    done: false,
    children: copies.length === 0 ? [blankNode(nextId(), UNTITLED)] : copies,
  };
}

/** Start from Template: a new Story copying the whole Template. */
export function storyFromTemplate(template: Tree, nextId: NextId): Applied | Refusal {
  if (template.kind !== "template") {
    return refuse("Only a Template can start a Story.");
  }
  const root = copyWithBlankLeaves(template.root, nextId);
  if (countNodes(root) > NODE_CAP) {
    return refuse(NODE_CAP_REFUSAL);
  }
  return { ok: true, tree: treeAround(nextId(), "story", root) };
}

/** Add from Template: a Template Node copied under a Story's Node. */
export function addFromTemplate(story: Tree, template: Tree, add: TemplateAdd, nextId: NextId): Applied | Refusal {
  if (story.kind !== "story" || template.kind !== "template") {
    return refuse("Only a Template can be added, and only to a Story.");
  }
  const parent = placeOf(story, add.parentId);
  const source = placeOf(template, add.templateNodeId);
  if (parent === undefined || source === undefined) {
    return refuse(GONE);
  }
  const copy = copyWithBlankLeaves(source.node, nextId);
  if (countNodes(story.root) + countNodes(copy) > NODE_CAP) {
    return refuse(NODE_CAP_REFUSAL);
  }
  if (parent.level + levelsSpanned(copy) > DEEPEST_LEVEL.story) {
    return refuse(LEVEL_REFUSALS.story);
  }
  // The Node copied under becomes a Branch and loses its tick.
  const root = replaceNode(story.root, add.parentId, (found) => ({
    ...found,
    done: false,
    children: found.children.toSpliced(add.position ?? found.children.length, 0, copy),
  }));
  return { ok: true, tree: { ...story, root } };
}
