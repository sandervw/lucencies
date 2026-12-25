// The Sample: a small Story a Visitor edits on the landing page.

import { CURRENT_FORMAT_VERSION, DEFAULT_WORD_WEIGHT, madeNode, type Node, type Tree } from "./tree";

const sampleNode = (id: string, name: string, text: string, wordWeight: number): Node =>
  madeNode({ id, name, text, wordWeight, children: [] });

const prologue: Node = {
  ...sampleNode(
    "sample-prologue",
    "Prologue",
    "The moon lay flat against the becalmed sea, under the lighthouse keeper's window...",
    25,
  ),
  done: true,
};

const adrift = sampleNode("sample-adrift", "Adrift", "Describe the lighthouse keeper's journey upon the waves.", 50);

const landHo = sampleNode("sample-land-ho", "Land-ho", "", 25);

const root: Node = {
  ...sampleNode(
    "sample-root",
    "Sample Story",
    "*Each leaf below has a word limit derived from its parent.*\n*Ticking a leaf marks it 'Done'.*",
    DEFAULT_WORD_WEIGHT,
  ),
  children: [prologue, adrift, landHo],
};

/** The Sample Story: limits, Room, and Done all show. */
export const SAMPLE_STORY: Tree = {
  id: "sample",
  kind: "story",
  formatVersion: CURRENT_FORMAT_VERSION,
  wordLimit: 60,
  archived: false,
  root,
};
