// Turns a drop into a move Edit or an Add from Template.

import { placeOf, type Edit, type TemplateAdd, type Tree } from "../../core/trees/index";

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
