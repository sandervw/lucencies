// Word counts, Word limits, Room, and Done, read from a Story.

import { blocksOf, plainTextOf, type Block } from "./node-text";
import type { Node, Tree } from "./tree";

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

/** The words in a Block: runs of non-space characters, Markdown aside. */
export function countBlockWords(block: Block): number {
  return block.lines.reduce((sum, line) => sum + (plainTextOf(line).match(/\S+/g)?.length ?? 0), 0);
}

/** The words in a Node text. */
export function countWords(text: string): number {
  return blocksOf(text).reduce((sum, block) => sum + countBlockWords(block), 0);
}

// A Leaf counts its own text; a Branch counts its Leaves.
function countedWords(node: Node): number {
  return node.children.length === 0 ? node.wordCount : wordsIn(node.children);
}

function wordsIn(children: readonly Node[]): number {
  return children.reduce((sum, child) => sum + countedWords(child), 0);
}

function isDone(node: Node): boolean {
  return node.children.length === 0 ? node.done : node.children.every(isDone);
}

// Over is past the Node's own limit; Full has no Room left.
function fillOf(wordCount: number, wordLimit: number | undefined, room: number): Fill {
  if (wordLimit !== undefined && wordCount > wordLimit) {
    return "over";
  }
  return room <= 0 ? "full" : "room";
}

function addTallies(tallies: Map<string, Tally>, node: Node, parent: Tally): void {
  const wordCount = countedWords(node);
  // A Node's share of its parent's limit, rounded down.
  const wordLimit = parent.wordLimit === undefined ? undefined : Math.floor((parent.wordLimit * node.wordWeight) / 100);
  const ownRoom = wordLimit === undefined ? Infinity : wordLimit - wordCount;
  const room = Math.min(ownRoom, parent.room);
  const tally: Tally = {
    isLeaf: node.children.length === 0,
    wordCount,
    wordLimit,
    room,
    fill: fillOf(wordCount, wordLimit, room),
    isDone: isDone(node),
  };
  tallies.set(node.id, tally);
  for (const child of node.children) {
    addTallies(tallies, child, tally);
  }
}

/** Every Node's Tally in a Story, by Node ID. */
export function talliesOf(story: Tree): ReadonlyMap<string, Tally> {
  const { root } = story;
  const wordCount = wordsIn(root.children);
  const wordLimit = story.wordLimit ?? undefined;
  // The Root is never a Leaf; an empty Story is not Done.
  const room = wordLimit === undefined ? Infinity : wordLimit - wordCount;
  const rootTally: Tally = {
    isLeaf: false,
    wordCount,
    wordLimit,
    room,
    fill: fillOf(wordCount, wordLimit, room),
    isDone: root.children.length > 0 && root.children.every(isDone),
  };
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
