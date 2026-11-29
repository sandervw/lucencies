// One reader per Format version; writers write the current one.

import type { Tree } from "../tree";
import type { StoredTree } from "./stored-tree";
import { readVersion1 } from "./version-1";

export { storedNodesOf } from "./stored-tree";
export type { StoredNode, StoredTree } from "./stored-tree";
export { readTemplateFile, templateFileOf } from "./template-file";

/** Read a stored Tree of any Format version into the current Tree. */
export function readStoredTree(stored: StoredTree): Tree {
  if (stored.formatVersion === 1) {
    return readVersion1(stored);
  }
  throw new Error(`Tree ${stored.id} has unknown format version ${stored.formatVersion}`);
}
