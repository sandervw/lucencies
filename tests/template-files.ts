// Template files for the rule tables and server tests.

import { CURRENT_FORMAT_VERSION, DEFAULT_WORD_WEIGHT } from "../src/core/trees/index";

/** A Template file's Node, as the file spells it. */
export type FileNode = Readonly<{ name: string; text: string; wordWeight: number; children: readonly FileNode[] }>;

/** A file Node at the default Word weight. */
export const fileNode = (name: string, children: readonly FileNode[] = [], text = ""): FileNode => ({
  name,
  text,
  wordWeight: DEFAULT_WORD_WEIGHT,
  children,
});

/** The text of a Template file with this Root. */
export const templateFileText = (root: FileNode): string => JSON.stringify({ formatVersion: CURRENT_FORMAT_VERSION, root });
