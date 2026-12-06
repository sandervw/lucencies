// A Story as Markdown: with headings, text only, and read back in.

import {
  LEVEL_REFUSALS,
  NAME_REFUSAL,
  NODE_CAP_REFUSAL,
  refuse,
  textRefusal,
  type Applied,
  type NextId,
  type Refusal,
} from "./refusals";
import { checkedName, passesByteCap } from "./node-checks";
import {
  DEEPEST_LEVEL,
  DEFAULT_WORD_WEIGHT,
  NAME_LENGTH_CAP,
  NODE_CAP,
  TEXT_BYTE_CAPS,
  UNTITLED,
  treeAround,
  type Node,
  type Tree,
} from "./tree";
import { countWords } from "./words";

const LINE_BREAK = /\r?\n/;
const HEADING = /^(#{1,6})(?:[ \t]+(.*))?$/;

// A text line that looks like a heading gains a backslash.
const escapeLine = (line: string): string => (/^\\*#/.test(line) ? `\\${line}` : line);
const unescapeLine = (line: string): string => (/^\\+#/.test(line) ? line.slice(1) : line);

/** A Story file with headings: each Node's name, then its text. */
export function storyFileWithHeadings(story: Tree): string {
  const sectionsOf = (node: Node, level: number): string[] => [
    `${"#".repeat(level)} ${node.name}`,
    ...(node.text.trim() === "" ? [] : [node.text.trim().split(LINE_BREAK).map(escapeLine).join("\n")]),
    ...node.children.flatMap((child) => sectionsOf(child, level + 1)),
  ];
  return `${sectionsOf(story.root, 1).join("\n\n")}\n`;
}

/** A Story file as text only: every Leaf's text, in order. */
export function storyFileTextOnly(story: Tree): string {
  const textsUnder = (node: Node): string[] =>
    node.children.length === 0 ? [node.text.trim()] : node.children.flatMap(textsUnder);
  const texts = story.root.children.flatMap(textsUnder).filter((text) => text !== "");
  return `${texts.join("\n\n")}\n`;
}

/** The file name a Tree downloads under, named after its Root. */
export function fileNameOf(tree: Tree): string {
  const extension = tree.kind === "story" ? "md" : "json";
  return `${tree.root.name.replaceAll(/[\\/:*?"<>|]/g, "-")}.${extension}`;
}

// A heading and its lines; the file itself is level 0.
type Section = Readonly<{ level: number; name: string; lines: readonly string[] }>;
type OpenSection = Section & { lines: string[] };

// The Section a heading line opens; undefined for a text line.
function headingIn(line: string): OpenSection | undefined {
  const [, marks = "", name = ""] = HEADING.exec(line) ?? [];
  return marks === "" ? undefined : { level: marks.length, name: name.trim() || UNTITLED, lines: [] };
}

// The lines before the first heading, then one Section per heading.
function splitAtHeadings(text: string): Readonly<{ opening: string[]; headed: Section[] }> {
  const opening: string[] = [];
  const headed: OpenSection[] = [];
  for (const line of text.split(LINE_BREAK)) {
    const heading = headingIn(line);
    if (heading === undefined) {
      (headed.at(-1)?.lines ?? opening).push(unescapeLine(line));
    } else {
      headed.push(heading);
    }
  }
  return { opening, headed };
}

// The name a Story takes from its file, without the extension.
function storyNameFrom(fileName: string): string {
  const bare = fileName.replace(/\.[^.]*$/, "").trim().slice(0, NAME_LENGTH_CAP);
  return bare === "" ? UNTITLED : bare;
}

// The Root first: the file's one top heading, or the file itself.
function sectionsOf(file: Readonly<{ fileName: string; text: string }>): readonly Section[] {
  const { opening, headed } = splitAtHeadings(file.text);
  const fileRoot = { level: 0, name: storyNameFrom(file.fileName), lines: opening };
  const [first, ...others] = headed;
  if (first === undefined) {
    // A file with no headings becomes one Leaf.
    return [{ ...fileRoot, lines: [] }, { level: 1, name: UNTITLED, lines: opening }];
  }
  const isBlankOpening = opening.every((line) => line.trim() === "");
  const hasOwnRoot = isBlankOpening && others.every((other) => other.level > first.level);
  return hasOwnRoot ? headed : [fileRoot, ...headed];
}

// Each Section's parent: the nearest one above with a lower level.
function parentsOf(sections: readonly Section[]): number[] {
  const open: { index: number; level: number }[] = [];
  return sections.map((section, index) => {
    while ((open.at(-1)?.level ?? -1) >= section.level) {
      open.pop();
    }
    const parent = open.at(-1)?.index ?? -1;
    open.push({ index, level: section.level });
    return parent;
  });
}

const textOf = (section: Section): string => section.lines.join("\n").trim();

function refusalFor(sections: readonly Section[], parents: readonly number[]): string | undefined {
  const levelOf = (index: number): number => (index < 0 ? 0 : 1 + levelOf(parents[index] ?? -1));
  const textCap = TEXT_BYTE_CAPS.story;
  if (sections.length > NODE_CAP) {
    return NODE_CAP_REFUSAL;
  }
  if (sections.some((_, index) => levelOf(index) > DEEPEST_LEVEL.story)) {
    return LEVEL_REFUSALS.story;
  }
  if (sections.some((section) => typeof checkedName(section.name) !== "string")) {
    return NAME_REFUSAL;
  }
  if (sections.some((section) => passesByteCap(textOf(section), textCap))) {
    return textRefusal(textCap);
  }
  return undefined;
}

/** Read a Story file into a new Story, one Node per heading. */
export function readStoryFile(file: Readonly<{ fileName: string; text: string }>, nextId: NextId): Applied | Refusal {
  const sections = sectionsOf(file);
  const parents = parentsOf(sections);
  const refusal = refusalFor(sections, parents);
  if (refusal !== undefined) {
    return refuse(refusal);
  }
  const nodeFrom = (section: Section, index: number): Node => ({
    id: nextId(),
    name: section.name,
    text: textOf(section),
    wordWeight: DEFAULT_WORD_WEIGHT,
    wordCount: countWords(textOf(section)),
    done: false,
    children: sections.flatMap((child, childIndex) => (parents[childIndex] === index ? [nodeFrom(child, childIndex)] : [])),
  });
  const roots = sections.flatMap((section, index) => (parents[index] === -1 ? [nodeFrom(section, index)] : []));
  const [root] = roots;
  if (root === undefined || roots.length > 1) {
    throw new Error(`A Story file read as ${roots.length} roots, not one`);
  }
  return { ok: true, tree: treeAround(nextId(), "story", root) };
}
