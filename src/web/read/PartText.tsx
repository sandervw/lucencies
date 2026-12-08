import { plainTextOf, type Block, type PublishedPart } from "../../core/trees/index";
import { BlockView, readingBlocksOf } from "../frame/index";

const HEADINGS = ["h2", "h3", "h4", "h5", "h6"] as const;

/** A paragraph or a list, bookmarked by its number. */
type Paragraph = Readonly<{ block: Block; number: number; before: number; words: number }>;
type ShownNode = Readonly<{ level: number; name: string; paragraphs: readonly Paragraph[] }>;

// A Node's Level picks its heading: level 2 is h2.
const headingOf = (level: number) => HEADINGS[Math.min(Math.max(level - 2, 0), HEADINGS.length - 1)] ?? "h6";

const wordsIn = (block: Block): number =>
  block.lines.reduce((sum, line) => sum + (plainTextOf(line).match(/\S+/g)?.length ?? 0), 0);

// Number each paragraph in the Part and count the words before it.
function shownNodesOf(part: PublishedPart, wordsBefore: number): ShownNode[] {
  let before = wordsBefore;
  let number = 0;
  return part.nodes.map(({ level, name, text }) => {
    const paragraphs = readingBlocksOf(text).map((block) => {
      const paragraph = { block, number, before, words: wordsIn(block) };
      number += 1;
      before += paragraph.words;
      return paragraph;
    });
    return { level, name, paragraphs };
  });
}

interface NodeTextProps {
  readonly partNumber: number;
  readonly node: ShownNode;
  readonly hasRest: boolean;
}

const NodeText = ({ partNumber, node, hasRest }: NodeTextProps) => {
  const Heading = headingOf(node.level);
  return (
    <>
      {hasRest ? (
        <p className="read-rest" aria-hidden="true">
          * * *
        </p>
      ) : null}
      {node.name === "" ? null : <Heading>{node.name}</Heading>}
      {node.paragraphs.map((paragraph) => (
        <BlockView
          key={paragraph.number}
          block={paragraph.block}
          data-part={partNumber}
          data-paragraph={paragraph.number}
          data-before={paragraph.before}
          data-words={paragraph.words}
        />
      ))}
    </>
  );
};

interface PartTextProps {
  readonly partNumber: number;
  readonly part: PublishedPart;
  readonly wordsBefore: number;
  readonly isLast: boolean;
}

/** One Part as plain text; unnamed Leaves are parted by a rest. */
export const PartText = ({ partNumber, part, wordsBefore, isLast }: PartTextProps) => {
  const nodes = shownNodesOf(part, wordsBefore);
  const leafNumbers = nodes.flatMap((node, index) => (node.paragraphs.length > 0 ? [index] : []));
  // With headings off, a rest marks each Leaf after the first.
  const restsBefore = new Set(nodes.some((node) => node.name !== "") ? [] : leafNumbers.slice(1));
  return (
    <section data-part={partNumber}>
      {nodes.map((node, index) => (
        <NodeText key={index} partNumber={partNumber} node={node} hasRest={restsBefore.has(index)} />
      ))}
      {isLast ? <p className="read-end">The end</p> : null}
    </section>
  );
};
