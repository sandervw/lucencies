import type { Fill, Node, Tally } from "../../core/trees/index";

import type { ApplyEdit } from "./use-tree-editor";

const FILL_MARKS: Readonly<Record<Fill, string>> = { room: "", full: " · Full", over: " · Over" };

const wordsLabel = (tally: Tally): string => {
  const count = tally.wordCount.toLocaleString("en-US");
  const limit = tally.wordLimit === undefined ? "" : ` / ${tally.wordLimit.toLocaleString("en-US")}`;
  return `${count}${limit} words${tally.isLeaf ? FILL_MARKS[tally.fill] : ""}`;
};

interface TallyMarksProps {
  readonly node: Node;
  readonly tally: Tally;
  readonly edit: ApplyEdit;
}

/** A Story Node's words, and its Done tick or mark. */
export const TallyMarks = ({ node, tally, edit }: TallyMarksProps) => (
  <>
    <span className="card-description" style={{ whiteSpace: "nowrap" }}>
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
    {!tally.isLeaf && tally.isDone ? <span className="card-description">Done</span> : null}
  </>
);
