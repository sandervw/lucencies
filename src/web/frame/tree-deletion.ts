// Deleting a Tree: what a Writer reads, and the request.

import { deleteTree, describeProblem } from "../api-client/index";
import { TREE_KIND_NAMES, type TreeKind } from "../../core/trees/index";

/** The question asked before a Tree is deleted. */
export const deleteQuestionOf = (kind: TreeKind, name: string): string =>
  `Delete the ${TREE_KIND_NAMES[kind].one} "${name}"? This cannot be undone.`;

/** Delete a Tree; resolves to the problem line if it failed. */
export async function requestDelete(tree: Readonly<{ id: string; kind: TreeKind }>): Promise<string | undefined> {
  try {
    await deleteTree(tree.id);
    return undefined;
  } catch (error) {
    return describeProblem(error, `Couldn't delete the ${TREE_KIND_NAMES[tree.kind].one}. Try again.`);
  }
}
