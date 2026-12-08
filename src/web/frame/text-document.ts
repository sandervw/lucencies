// A Node's text to and from the text box's document.

import type { JSONContent } from "@tiptap/core";

import { blocksOf, textOf, type Block, type Line, type Span } from "../../core/trees/index";

const LIST_TYPES = { bullets: "bulletList", numbers: "orderedList" } as const;

const textNodesOf = (line: Line): JSONContent[] =>
  line
    .filter((span) => span.text !== "")
    .map((span) => ({
      type: "text",
      text: span.text,
      marks: [...(span.isBold ? [{ type: "bold" }] : []), ...(span.isItalic ? [{ type: "italic" }] : [])],
    }));

// Each line is a paragraph, so Enter starts a line, as before.
const paragraphOf = (line: Line): JSONContent => ({ type: "paragraph", content: textNodesOf(line) });

function nodesOf(block: Block): JSONContent[] {
  if (block.kind === "paragraph") return block.lines.map(paragraphOf);
  const items = block.lines.map((line) => ({ type: "listItem", content: [paragraphOf(line)] }));
  const attributes = block.kind === "numbers" ? { start: block.start } : {};
  return [{ type: LIST_TYPES[block.kind], attrs: attributes, content: items }];
}

/** A Node's text as the text box's document. */
export const documentOf = (text: string): JSONContent => {
  const content = blocksOf(text).flatMap(nodesOf);
  return { type: "doc", content: content.length === 0 ? [{ type: "paragraph" }] : content };
};

const hasMark = (node: JSONContent, type: string): boolean => node.marks?.some((mark) => mark.type === type) ?? false;

const spanOf = (node: JSONContent): Span => ({
  text: node.text ?? "",
  isBold: hasMark(node, "bold"),
  isItalic: hasMark(node, "italic"),
});

// A paragraph's lines, split at its line breaks.
function linesOf(paragraph: JSONContent): Line[] {
  const lines: Span[][] = [[]];
  for (const node of paragraph.content ?? []) {
    if (node.type === "hardBreak") lines.push([]);
    else lines.at(-1)?.push(spanOf(node));
  }
  return lines;
}

const SPACE: Span = { text: " ", isBold: false, isItalic: false };

// A list item is one line; a nested list's items follow it.
function itemLinesOf(item: JSONContent): Line[] {
  return (item.content ?? []).flatMap((child) => {
    if (child.type !== "paragraph") return listLinesOf(child);
    return [linesOf(child).flatMap((line, index) => (index > 0 ? [SPACE, ...line] : line))];
  });
}

function listLinesOf(list: JSONContent): Line[] {
  return (list.content ?? []).flatMap(itemLinesOf);
}

function blockOf(node: JSONContent): Block {
  if (node.type === "bulletList") return { kind: "bullets", lines: listLinesOf(node), start: 1 };
  if (node.type === "orderedList") return { kind: "numbers", lines: listLinesOf(node), start: Number(node.attrs?.["start"] ?? 1) };
  return { kind: "paragraph", lines: linesOf(node), start: 1 };
}

/** The text box's document as a Node's text. */
export const textOfDocument = (document: JSONContent): string => textOf((document.content ?? []).map(blockOf));
