// Format version 1: one row per Node; a Template file nests them.

import * as validation from "zod";

import { LEVEL_REFUSALS, NAME_REFUSAL, WORD_WEIGHT_REFUSAL, passesByteCap, textRefusal } from "../refusals";
import {
  CURRENT_FORMAT_VERSION,
  DEEPEST_LEVEL,
  NAME_LENGTH_CAP,
  TEXT_BYTE_CAPS,
  countNodes,
  type Node,
  type Tree,
} from "../tree";
import type { StoredNode, StoredTree } from "./stored-tree";

/** Read version 1 rows into the current Tree. */
export function readVersion1(stored: StoredTree): Tree {
  const rowsByParent = new Map<string | null, StoredNode[]>();
  for (const row of stored.nodes) {
    rowsByParent.set(row.parentId, [...(rowsByParent.get(row.parentId) ?? []), row]);
  }
  const build = (row: StoredNode): Node => ({
    id: row.id,
    name: row.name,
    text: row.text,
    wordWeight: row.wordWeight,
    wordCount: row.wordCount,
    done: row.done,
    children: (rowsByParent.get(row.id) ?? []).toSorted((first, second) => first.position - second.position).map(build),
  });
  const [rootRow, ...otherRoots] = rowsByParent.get(null) ?? [];
  if (rootRow === undefined || otherRoots.length > 0) {
    throw new Error(`Tree ${stored.id} has ${otherRoots.length + (rootRow === undefined ? 0 : 1)} roots, not one`);
  }
  const root = build(rootRow);
  if (countNodes(root) !== stored.nodes.length) {
    throw new Error(`Tree ${stored.id} stores nodes its root does not reach`);
  }
  return {
    id: stored.id,
    kind: stored.kind,
    formatVersion: CURRENT_FORMAT_VERSION,
    wordLimit: stored.wordLimit,
    archived: stored.archived,
    root,
  };
}

/** One Node of a version 1 Template file. */
export type FileNode = Readonly<{ name: string; text: string; wordWeight: number; children: readonly FileNode[] }>;

const textCap = TEXT_BYTE_CAPS.template;
const noChildren = validation
  .array(validation.unknown())
  .max(0, LEVEL_REFUSALS.template)
  .transform((): FileNode[] => []);

// One schema per Level, so no file nests past the deepest.
function fileNodeAt(level: number): validation.ZodType<FileNode> {
  return validation.strictObject({
    name: validation.string().trim().min(1, NAME_REFUSAL).max(NAME_LENGTH_CAP, NAME_REFUSAL),
    text: validation.string().refine((text) => !passesByteCap(text, textCap), textRefusal(textCap)),
    wordWeight: validation.number(WORD_WEIGHT_REFUSAL).int(WORD_WEIGHT_REFUSAL).min(1, WORD_WEIGHT_REFUSAL).max(100, WORD_WEIGHT_REFUSAL),
    children: level < DEEPEST_LEVEL.template ? validation.array(fileNodeAt(level + 1)) : noChildren,
  });
}

/** A version 1 Template file: its Format version and its Root. */
export const templateFileVersion1 = validation.strictObject({
  formatVersion: validation.literal(1),
  root: fileNodeAt(1),
});
