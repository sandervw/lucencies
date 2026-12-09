// Core's two answers to a change, and the Refusals rules share.

import {
  DEEPEST_LEVEL,
  NAME_LENGTH_CAP,
  NODE_CAP,
  TREE_KIND_NAMES,
  WORD_WEIGHT_CAP,
  WORD_WEIGHT_MINIMUM,
  type Tree,
  type TreeKind,
} from "./tree";

/** Core's answer to a change that breaks a rule. */
export type Refusal = Readonly<{ ok: false; reason: string }>;

/** The new Tree an allowed change makes. */
export type Applied = Readonly<{ ok: true; tree: Tree }>;

/** Makes one fresh ID per call; shells pass randomness in. */
export type NextId = () => string;

/** A Refusal carrying its reason. */
export const refuse = (reason: string): Refusal => ({ ok: false, reason });

/** The Refusal for a Node that left the Tree. */
export const GONE = "That node is no longer in the tree.";

/** The Refusal for a Tree past the Node cap. */
export const NODE_CAP_REFUSAL = `A tree holds at most ${NODE_CAP} nodes.`;

/** The Refusal for a name that is empty or too long. */
export const NAME_REFUSAL = `A name has 1 to ${NAME_LENGTH_CAP} characters.`;

/** The Refusal for words past a Leaf's Room. */
export const NO_ROOM_REFUSAL = "This leaf has no room for those words. Delete some first.";

/** The Refusal for a Word weight outside its range. */
export const WORD_WEIGHT_REFUSAL = `A word weight is a whole number from ${WORD_WEIGHT_MINIMUM} to ${WORD_WEIGHT_CAP}.`;

// A Level's number as a Refusal spells it, from one.
const LEVEL_WORDS = ["one", "two", "three", "four", "five", "six"];

function levelRefusalFor(kind: TreeKind): string {
  const deepest = DEEPEST_LEVEL[kind];
  const word = LEVEL_WORDS[deepest - 1];
  if (word === undefined) {
    throw new Error(`Level ${deepest} has no word to spell it`);
  }
  return `A ${TREE_KIND_NAMES[kind].one} goes down to ${word} levels.`;
}

/** The Refusal for a Node below the deepest Level, by kind. */
export const LEVEL_REFUSALS: Readonly<Record<TreeKind, string>> = {
  template: levelRefusalFor("template"),
  story: levelRefusalFor("story"),
};

/** The Refusal for a text past the byte cap. */
export const textRefusal = (byteCap: number): string => `A node's text holds at most ${byteCap / 1024} KB here.`;
