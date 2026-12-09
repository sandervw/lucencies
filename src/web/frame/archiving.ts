// Archiving or restoring a Story, from a list or its editor.

import { describeProblem, sendEdit } from "../api-client/index";
import type { ArchiveMove } from "../../core/trees/index";

/** Archive or restore a Story; resolves to its problem line, if any. */
export async function requestArchiveMove(treeId: string, move: ArchiveMove): Promise<string | undefined> {
  try {
    await sendEdit(treeId, { type: move });
    return undefined;
  } catch (error) {
    return describeProblem(error, "Couldn't move the Story. Try again.");
  }
}
