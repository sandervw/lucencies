// The Sample in the editor's look; core applies Edits, nothing is sent.

import { useMemo, useRef, useState } from "react";

import { SAMPLE_STORY, applyEdit, placeOf, talliesOf, type Edit } from "../../core/trees/index";
import { CarryArea, useCarrying } from "../frame/index";

import { ChildList } from "./ChildCard";
import { useFocusedId } from "./focus";
import { FocusedNode } from "./FocusedNode";
import { moveForDrop } from "./moves";
import type { ApplyEdit, NodeActions, WriteText } from "./use-tree-editor";

const SIGN_UP = "/signup";

/** The Sample Story, held only in this page's memory. */
export const SampleStory = () => {
  const [tree, setTree] = useState(SAMPLE_STORY);
  // The newest copy; Edits in one tick build on it.
  const newestTree = useRef(SAMPLE_STORY);
  const [problem, setProblem] = useState<string>();
  const tallies = useMemo(() => talliesOf(tree), [tree]);
  const focus = placeOf(tree, useFocusedId()) ?? { node: tree.root, parent: undefined, level: 1 };

  const apply = (change: Edit): string | undefined => {
    const applied = applyEdit(newestTree.current, change);
    if (!applied.ok) return applied.reason;
    newestTree.current = applied.tree;
    setTree(applied.tree);
    return undefined;
  };

  const edit: ApplyEdit = (change) => {
    const reason = apply(change);
    setProblem(reason);
    return reason === undefined;
  };

  const writeText: WriteText = (nodeId, text) => {
    const reason = apply({ type: "setText", nodeId, text });
    return reason === undefined ? undefined : { reason, offersPricing: false };
  };

  const carrying = useCarrying((cardId, targetId) => {
    const move = moveForDrop(focus.node, cardId, targetId);
    if (move !== undefined) edit(move);
  });

  const actions: NodeActions = { tree, edit, writeText, saveText: () => undefined, tallies };
  const carriedName = placeOf(tree, carrying.carriedId ?? "")?.node.name;

  return (
    // A block, so the child list grows instead of scrolling.
    <section aria-label="Sample Story">
      <div className="card-header">
        <span className="flex-child-grow" />
        <a className="btn" href={SIGN_UP}>
          Save
        </a>
      </div>
      {problem === undefined ? null : <p role="alert">{problem}</p>}
      <CarryArea carrying={carrying} carriedName={carriedName} isBinnable={false}>
        {/* Archiving needs an account, as saving does. */}
        <FocusedNode key={focus.node.id} place={focus} actions={actions} onToggleArchive={() => window.location.assign(SIGN_UP)} />
        <ChildList place={focus} actions={actions} />
      </CarryArea>
    </section>
  );
};
