// Turns a drop or a tap into a move Edit.

import { placeOf, type Edit, type Node, type TemplateAdd, type Tree } from "../../core/trees/index";

/** The four tap controls that move a Node. */
export const TAP_MOVES = ["up", "down", "in", "out"] as const;

/** One tap control's direction. */
export type TapMove = (typeof TAP_MOVES)[number];

/** The drop target that deletes a Node. */
export const BIN_ID = "bin";

/** The drop target that makes a Node another's last child. */
export const intoId = (nodeId: string): string => `into:${nodeId}`;

/** The drop target ID that puts a Node just before another. */
export const beforeId = (nodeId: string): string => `before:${nodeId}`;

/** The drag ID of a Template on the Story editor's shelf. */
export const shelfId = (templateId: string): string => `template:${templateId}`;

/** The Add from Template a drop asks for, if any. */
export function templateAddForDrop(draggedId: string, targetId: string): TemplateAdd | undefined {
  const [source, templateId = ""] = draggedId.split(":");
  const [kind, parentId = ""] = targetId.split(":");
  return source === "template" && kind === "into" ? { parentId, templateId } : undefined;
}

const moveTo = (nodeId: string, parentId: string, position: number): Edit => ({
  type: "move",
  nodeId,
  parentId,
  position,
});

/** The move a drop asks for; undefined when it changes nothing. */
export function moveForDrop(tree: Tree, nodeId: string, targetId: string): Edit | undefined {
  const [kind, anchorId = ""] = targetId.split(":");
  const dragged = placeOf(tree, nodeId);
  const anchor = placeOf(tree, anchorId);
  // A Node dropped on its own place changes nothing.
  if (dragged === undefined || anchor === undefined || anchorId === nodeId) {
    return undefined;
  }
  if (kind === "into") {
    return moveTo(nodeId, anchorId, anchor.node.children.length);
  }
  if (kind !== "before" || anchor.parent === undefined) {
    return undefined;
  }
  // The position counts siblings once the dragged Node is lifted out.
  const siblings = anchor.parent.children.filter((child) => child.id !== nodeId);
  return moveTo(nodeId, anchor.parent.id, siblings.findIndex((child) => child.id === anchorId));
}

// A move among siblings; undefined past either end.
function moveBeside(nodeId: string, parent: Node, position: number): Edit | undefined {
  const isInside = position >= 0 && position < parent.children.length;
  return isInside ? moveTo(nodeId, parent.id, position) : undefined;
}

// Under the sibling just above, as its last child.
function moveIn(nodeId: string, parent: Node, index: number): Edit | undefined {
  const previous = parent.children[index - 1];
  return previous === undefined ? undefined : moveTo(nodeId, previous.id, previous.children.length);
}

// Out to the parent's level, just after the parent.
function moveOut(tree: Tree, nodeId: string, parent: Node): Edit | undefined {
  const grandparent = placeOf(tree, parent.id)?.parent;
  if (grandparent === undefined) {
    return undefined;
  }
  const parentIndex = grandparent.children.findIndex((child) => child.id === parent.id);
  return moveTo(nodeId, grandparent.id, parentIndex + 1);
}

/** The move a tap control asks for; undefined when it cannot move. */
export function moveForTap(tree: Tree, nodeId: string, direction: TapMove): Edit | undefined {
  const parent = placeOf(tree, nodeId)?.parent;
  if (parent === undefined) {
    return undefined;
  }
  const index = parent.children.findIndex((child) => child.id === nodeId);
  switch (direction) {
    case "up":
      return moveBeside(nodeId, parent, index - 1);
    case "down":
      return moveBeside(nodeId, parent, index + 1);
    case "in":
      return moveIn(nodeId, parent, index);
    case "out":
      return moveOut(tree, nodeId, parent);
  }
}
