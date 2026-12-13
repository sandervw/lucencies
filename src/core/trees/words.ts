// Word counts, Word limits, Room, and Done, read from a Story.

import { WORD_WEIGHT_CAP, isChildless, type Node, type Tree, type TreeKind } from "./tree";

/** Whether a Node has Room, is Full, or is Over. */
export type Fill = "room" | "full" | "over";

/** What a Story shows beside one Node. */
export type Tally = Readonly<{
  isLeaf: boolean;
  wordCount: number;
  wordLimit: number | undefined;
  room: number;
  fill: Fill;
  isDone: boolean;
}>;

/** A whole number as shown to a Writer, like 25,000. */
export function formatWords(words: number): string {
  return words.toLocaleString("en-US");
}

// A Leaf counts its own text; a Branch counts its Leaves.
function countedWords(node: Node): number {
  return isChildless(node) ? node.wordCount : wordsIn(node.children);
}

function wordsIn(children: readonly Node[]): number {
  return children.reduce((sum, child) => sum + countedWords(child), 0);
}

function isDone(node: Node): boolean {
  return isChildless(node) ? node.done : node.children.every(isDone);
}

// Over is past the Node's own limit; Full has no Room left.
function fillOf(wordCount: number, wordLimit: number | undefined, room: number): Fill {
  if (wordLimit !== undefined && wordCount > wordLimit) {
    return "over";
  }
  return room <= 0 ? "full" : "room";
}

type Counted = Pick<Tally, "isLeaf" | "wordCount" | "isDone">;

// Room is the lesser of a Node's own and its parent's.
function tallyOf(counted: Counted, wordLimit: number | undefined, parentRoom: number): Tally {
  const { isLeaf, wordCount } = counted;
  const ownRoom = wordLimit === undefined ? Infinity : wordLimit - wordCount;
  const room = Math.min(ownRoom, parentRoom);
  return { isLeaf, wordCount, wordLimit, room, fill: fillOf(wordCount, wordLimit, room), isDone: counted.isDone };
}

function addTallies(tallies: Map<string, Tally>, node: Node, parent: Tally): void {
  const counted = { isLeaf: isChildless(node), wordCount: countedWords(node), isDone: isDone(node) };
  // A Node's share of its parent's limit, rounded down.
  const wordLimit =
    parent.wordLimit === undefined ? undefined : Math.floor((parent.wordLimit * node.wordWeight) / WORD_WEIGHT_CAP);
  const tally = tallyOf(counted, wordLimit, parent.room);
  tallies.set(node.id, tally);
  for (const child of node.children) {
    addTallies(tallies, child, tally);
  }
}

/** Whether a kind of Tree can ever be Done: only a Story. */
export const canBeDone = (kind: TreeKind): boolean => kind === "story";

/** Whether a Tree is a Story with every Leaf Done; never empty. */
export function isStoryDone(tree: Tree): boolean {
  const { root } = tree;
  return canBeDone(tree.kind) && !isChildless(root) && root.children.every(isDone);
}

/** Every Node's Tally in a Story, by Node ID. */
export function talliesOf(story: Tree): ReadonlyMap<string, Tally> {
  const { root } = story;
  const counted = { isLeaf: false, wordCount: wordsIn(root.children), isDone: isStoryDone(story) };
  const rootTally = tallyOf(counted, story.wordLimit ?? undefined, Infinity);
  const tallies = new Map([[root.id, rootTally]]);
  for (const child of root.children) {
    addTallies(tallies, child, rootTally);
  }
  return tallies;
}

/** The words a Tree's Leaves hold; a Template holds none. */
export function wordCountOf(tree: Tree): number {
  return tree.kind === "story" ? wordsIn(tree.root.children) : 0;
}

/** Whether a Node's text may go from one Word count to another. */
export function mayHoldWords(tree: Tree, nodeId: string, wordsBefore: number, wordsAfter: number): boolean {
  if (tree.kind !== "story" || wordsAfter <= wordsBefore) {
    return true;
  }
  const tally = talliesOf(tree).get(nodeId);
  if (tally === undefined || !tally.isLeaf) {
    return true;
  }
  // Room is measured from the count the Tree holds.
  return wordsAfter <= tally.wordCount + tally.room;
}
