// The Sample: a small Story a Visitor edits on the landing page.

import { CURRENT_FORMAT_VERSION, DEFAULT_WORD_WEIGHT, type Node, type Tree } from "./tree";
import { countWords } from "./words";

const sampleNode = (id: string, name: string, text: string, wordWeight: number): Node => ({
  id,
  name,
  text,
  wordWeight,
  wordCount: countWords(text),
  done: false,
  children: [],
});

// Opening fills its share exactly, so it shows Full and Done.
const opening: Node = {
  ...sampleNode("sample-opening", "Opening", "The lighthouse keeper found a letter in the lamp room, dated tomorrow, in her hand.", 25),
  done: true,
};

const middle = sampleNode("sample-middle", "Middle", "Describe what the letter asks.", 50);

const ending = sampleNode("sample-ending", "Ending", "", 25);

const root: Node = {
  ...sampleNode(
    "sample-root",
    "My First Story",
    "Each leaf below has a limit derived from the parent. Ticking a leaf marks it as done.",
    DEFAULT_WORD_WEIGHT,
  ),
  children: [opening, middle, ending],
};

/** The Sample Story: limits, Room, Full, and Done all show. */
export const SAMPLE_STORY: Tree = {
  id: "sample",
  kind: "story",
  formatVersion: CURRENT_FORMAT_VERSION,
  wordLimit: 60,
  archived: false,
  root,
};
