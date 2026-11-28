// The Accounts context: what a Writer may hold.

/** The most Trees of one kind a Writer may hold. */
export const TREE_CAP = 200;

/** Whether a Writer holding this many Trees may add one. */
export function mayAddTree(treeCount: number): boolean {
  return treeCount < TREE_CAP;
}
