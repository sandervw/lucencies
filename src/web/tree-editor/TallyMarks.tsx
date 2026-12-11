import { formatWords, type Node, type Tally } from "../../core/trees/index";

import type { ApplyEdit } from "./use-tree-editor";
import "./TallyMarks.css";

const wordsLabel = (tally: Tally): string => {
  const count = formatWords(tally.wordCount);
  const limit = tally.wordLimit === undefined ? "" : ` / ${formatWords(tally.wordLimit)}`;
  return `${count}${limit} words`;
};

interface TallyMarksProps {
  readonly node: Node;
  readonly tally: Tally;
  readonly edit: ApplyEdit;
}

/** A Story Node's words, coloured by its Fill, and its Done tick. */
export const TallyMarks = ({ node, tally, edit }: TallyMarksProps) => (
  <>
    <span
      className="card-description"
      style={{ whiteSpace: "nowrap" }}
      data-fill={tally.isLeaf ? tally.fill : undefined}
    >
      {wordsLabel(tally)}
    </span>
    {tally.isLeaf ? (
      <input
        type="checkbox"
        aria-label={`Done: ${node.name}`}
        checked={node.done}
        onChange={(event) => edit({ type: "setDone", nodeId: node.id, done: event.currentTarget.checked })}
      />
    ) : null}
    {!tally.isLeaf && tally.isDone ? <span className="visually-hidden">Done</span> : null}
  </>
);

/** A Story Node's card classes; a Done card turns to painting. */
export const tallyCardClass = (cardClass: string, tally: Tally | undefined): string =>
  tally?.isDone === true ? `${cardClass} done` : cardClass;
