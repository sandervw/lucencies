import { Fragment } from "react";
import type { HTMLAttributes, ReactNode } from "react";

import { blocksOf, plainTextOf, type Block, type Line, type Span } from "../../core/trees/index";

const spanView = (span: Span, index: number): ReactNode => {
  const italic = span.isItalic ? <em>{span.text}</em> : span.text;
  return <Fragment key={index}>{span.isBold ? <strong>{italic}</strong> : italic}</Fragment>;
};

const lineView = (line: Line): ReactNode => line.map(spanView);

const isBlank = (line: Line): boolean => plainTextOf(line).trim() === "";

// Lines between blank lines read as one paragraph.
function paragraphsOf(block: Block): Block[] {
  const groups: Line[][] = [];
  let isOpen = false;
  for (const line of block.lines) {
    if (isBlank(line)) {
      isOpen = false;
      continue;
    }
    if (isOpen) groups.at(-1)?.push(line);
    else groups.push([line]);
    isOpen = true;
  }
  return groups.map((lines) => ({ kind: "paragraph", lines, start: 1 }));
}

/** A Node's text as read: paragraphs part at blank lines. */
export const readingBlocksOf = (text: string): Block[] =>
  blocksOf(text).flatMap((block) => (block.kind === "paragraph" ? paragraphsOf(block) : [block]));

interface BlockViewProps extends HTMLAttributes<HTMLElement> {
  readonly block: Block;
}

/** One paragraph or list; a paragraph's lines run together. */
export const BlockView = ({ block, ...attributes }: BlockViewProps) => {
  if (block.kind === "paragraph") {
    const lines = block.lines.map((line, index) => (
      <Fragment key={index}>
        {index > 0 ? "\n" : null}
        {lineView(line)}
      </Fragment>
    ));
    return <p {...attributes}>{lines}</p>;
  }
  const items = block.lines.map((line, index) => <li key={index}>{lineView(line)}</li>);
  if (block.kind === "bullets") return <ul {...attributes}>{items}</ul>;
  return (
    <ol start={block.start} {...attributes}>
      {items}
    </ol>
  );
};

/** A Node's text as read, with its bold, italics, and lists. */
export const ShownText = ({ text }: { readonly text: string }) =>
  readingBlocksOf(text).map((block, index) => <BlockView key={index} block={block} />);

/** A Node's text line by line, as its text box shows it. */
export const ShownLines = ({ text }: { readonly text: string }) =>
  blocksOf(text).flatMap((block, blockIndex) => {
    if (block.kind !== "paragraph") return [<BlockView key={blockIndex} block={block} />];
    return block.lines.map((line, index) => <p key={`${blockIndex} ${index}`}>{isBlank(line) ? <br /> : lineView(line)}</p>);
  });
