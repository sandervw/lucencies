import { useEffect, useState } from "react";

import type { Node, Tree } from "../../core/trees/index";

import { Icon } from "./icons";
import { TAP_MOVES, moveForTap, type TapMove } from "./moves";
import type { ApplyEdit } from "./use-tree-editor";

const SAVE_PAUSE_MILLISECONDS = 800;
const TAP_LABELS: Readonly<Record<TapMove, string>> = { up: "Move up", down: "Move down", in: "Move in", out: "Move out" };

/** What a Node's controls need: the Tree, the Edit door, and delete. */
export interface NodeActions {
  readonly tree: Tree;
  readonly edit: ApplyEdit;
  readonly askDelete: (node: Node) => void;
  /** Counts text typed but not yet sent. */
  readonly holdDraft: (change: 1 | -1) => void;
}

interface NodeFieldProps {
  readonly node: Node;
  readonly edit: ApplyEdit;
}

/** A Node's name; saved when the Writer leaves the field. */
export const NameField = ({ node, edit }: NodeFieldProps) => {
  const [draft, setDraft] = useState(node.name);
  const commit = () => {
    const isChanged = draft.trim() !== node.name;
    const wasApplied = isChanged && edit({ type: "rename", nodeId: node.id, name: draft });
    setDraft(wasApplied ? draft.trim() : node.name);
  };
  return (
    <input
      className="input-stretch"
      aria-label={`Name of ${node.name}`}
      placeholder="Name"
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
};

// Saved after a pause in typing, and when the Writer leaves.
const TextField = ({ node, actions }: { readonly node: Node; readonly actions: NodeActions }) => {
  const { edit, holdDraft } = actions;
  const [draft, setDraft] = useState(node.text);
  useEffect(() => {
    if (draft === node.text) return undefined;
    holdDraft(1);
    const save = () => edit({ type: "setText", nodeId: node.id, text: draft });
    const timer = window.setTimeout(save, SAVE_PAUSE_MILLISECONDS);
    return () => {
      window.clearTimeout(timer);
      holdDraft(-1);
    };
  }, [draft, node.id, node.text, edit, holdDraft]);
  const commit = () => {
    if (draft !== node.text) edit({ type: "setText", nodeId: node.id, text: draft });
  };
  return (
    <textarea
      className="input"
      aria-label={`Text of ${node.name}`}
      placeholder="Notes"
      rows={3}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
    />
  );
};

const WordWeightField = ({ node, edit }: NodeFieldProps) => {
  const [draft, setDraft] = useState(String(node.wordWeight));
  const commit = () => {
    const wordWeight = Number(draft);
    const isChanged = wordWeight !== node.wordWeight;
    const wasApplied = isChanged && edit({ type: "setWordWeight", nodeId: node.id, wordWeight });
    setDraft(String(wasApplied ? wordWeight : node.wordWeight));
  };
  return (
    <input
      className="input-center"
      aria-label={`Word weight of ${node.name}`}
      placeholder="Word weight"
      inputMode="numeric"
      size={3}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
};

const TapControls = ({ node, actions }: { readonly node: Node; readonly actions: NodeActions }) => (
  <>
    {TAP_MOVES.map((direction) => {
      const move = moveForTap(actions.tree, node.id, direction);
      const label = `${TAP_LABELS[direction]}: ${node.name}`;
      const tap = () => (move === undefined ? false : actions.edit(move));
      return (
        <button className="icon" type="button" key={direction} aria-label={label} disabled={move === undefined} onClick={tap}>
          <Icon name={direction} />
        </button>
      );
    })}
    <button className="icon" type="button" aria-label={`Delete ${node.name}`} onClick={() => actions.askDelete(node)}>
      <Icon name="bin" />
    </button>
  </>
);

interface NodeDetailsProps {
  readonly node: Node;
  readonly isRoot: boolean;
  readonly actions: NodeActions;
}

/** A Node's text, plus a Branch's Word weight and tap controls. */
export const NodeDetails = ({ node, isRoot, actions }: NodeDetailsProps) => (
  <div className="display-flex-column gap-small">
    <TextField node={node} actions={actions} />
    {isRoot ? null : (
      <div className="card-header">
        <span className="card-description">Word weight</span>
        <WordWeightField node={node} edit={actions.edit} />
        <TapControls node={node} actions={actions} />
      </div>
    )}
  </div>
);
