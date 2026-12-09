// What a Writer reads when deleting a Tree.

import { TREE_KIND_NAMES, type TreeKind } from "../../core/trees/index";

/** The question asked before a Tree is deleted. */
export const deleteQuestionOf = (kind: TreeKind, name: string): string =>
  `Delete the ${TREE_KIND_NAMES[kind].one} "${name}"? This cannot be undone.`;

/** The problem line for a Tree's failed delete. */
export const deleteFailureOf = (kind: TreeKind): string => `Couldn't delete the ${TREE_KIND_NAMES[kind].one}. Try again.`;
