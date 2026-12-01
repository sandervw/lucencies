// Turns a drop among a Node's children into a move Edit.

import type { Edit, Node } from "../../core/trees/index";

/** The drop target that is the list of children itself. */
export const LIST_ID = "list";

/** The drop target after the last child. */
export const END_ID = "end";

/** The drop target ID that puts a Node just before another. */
export const beforeId = (nodeId: string): string => `before:${nodeId}`;

/** The place among children a drop target names; otherwise the end. */
export function positionForDrop(children: readonly Node[], targetId: string): number {
  const position = children.findIndex((child) => beforeId(child.id) === targetId);
  return position < 0 ? children.length : position;
}

/** The move a drop asks for; undefined when it asks for none. */
export function moveForDrop(parent: Node, nodeId: string, targetId: string): Edit | undefined {
  // The position counts siblings once the dragged Node is lifted out.
  const siblings = parent.children.filter((child) => child.id !== nodeId);
  const isChild = siblings.length < parent.children.length;
  const position = targetId === END_ID ? siblings.length : siblings.findIndex((child) => beforeId(child.id) === targetId);
  return isChild && position >= 0 ? { type: "move", nodeId, parentId: parent.id, position } : undefined;
}
