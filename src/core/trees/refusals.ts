// Core's two answers to a change, and the Refusals rules share.

import * as validation from "zod";

import { NAME_LENGTH_CAP, NODE_CAP, type Tree, type TreeKind } from "./tree";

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

/** The Refusal for a Word weight outside 1 to 100. */
export const WORD_WEIGHT_REFUSAL = "A word weight is a whole number from 1 to 100.";

/** The Refusal for a Node below the deepest Level, by kind. */
export const LEVEL_REFUSALS: Readonly<Record<TreeKind, string>> = {
  template: "A Template goes down to five levels.",
  story: "A Story goes down to six levels.",
};

/** The Refusal for a text past the byte cap. */
export const textRefusal = (byteCap: number): string => `A node's text holds at most ${byteCap / 1024} KB here.`;

/** True when the text takes more bytes than the cap. */
export const passesByteCap = (text: string, byteCap: number): boolean => new TextEncoder().encode(text).length > byteCap;

/** A Node's name: trimmed, 1 to 120 characters. */
export const nameSchema = validation.string().trim().min(1, NAME_REFUSAL).max(NAME_LENGTH_CAP, NAME_REFUSAL);

/** A Word weight: a whole number from 1 to 100. */
export const wordWeightSchema = validation
  .number(WORD_WEIGHT_REFUSAL)
  .int(WORD_WEIGHT_REFUSAL)
  .min(1, WORD_WEIGHT_REFUSAL)
  .max(100, WORD_WEIGHT_REFUSAL);

/** A trimmed name, or the Refusal for an empty or long one. */
export function checkedName(name: string): string | Refusal {
  const parsed = nameSchema.safeParse(name);
  return parsed.success ? parsed.data : refuse(NAME_REFUSAL);
}
