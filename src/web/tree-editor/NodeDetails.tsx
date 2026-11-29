import type { Node } from "../../core/trees/index";

import { Icon } from "../frame/index";

import { TAP_MOVES, moveForTap, type TapMove } from "./moves";
import { TextField, WordLimitField, WordWeightField } from "./NodeFields";
import type { NodeActions } from "./use-tree-editor";

const TAP_LABELS: Readonly<Record<TapMove, string>> = { up: "Move up", down: "Move down", in: "Move in", out: "Move out" };

interface NodeControlProps {
  readonly node: Node;
  readonly actions: NodeActions;
}

const TapControls = ({ node, actions }: NodeControlProps) => (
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

// The tap way to Add from Template; a drag does the same.
const TemplatePicker = ({ node, actions }: NodeControlProps) => (
  <select
    className="input"
    aria-label={`Add from Template under ${node.name}`}
    value=""
    onChange={(event) => actions.addFromTemplate({ parentId: node.id, templateId: event.currentTarget.value })}
  >
    <option value="">Add from Template…</option>
    {actions.templates.map((template) => (
      <option key={template.id} value={template.id}>
        {template.name}
      </option>
    ))}
  </select>
);

interface NodeDetailsProps extends NodeControlProps {
  readonly isRoot: boolean;
}

/** A Node's text, weight, and tap controls; the Root's Word limit. */
export const NodeDetails = ({ node, isRoot, actions }: NodeDetailsProps) => {
  const isStory = actions.tree.kind === "story";
  return (
    <div className="display-flex-column gap-small">
      <TextField node={node} actions={actions} />
      {isRoot && isStory ? (
        <div className="card-header">
          <span className="card-description">Word limit</span>
          <WordLimitField tree={actions.tree} edit={actions.edit} />
        </div>
      ) : null}
      {isRoot ? null : (
        <div className="card-header">
          <span className="card-description">Word weight</span>
          <WordWeightField node={node} edit={actions.edit} />
          <TapControls node={node} actions={actions} />
        </div>
      )}
      {isStory && actions.templates.length > 0 ? <TemplatePicker node={node} actions={actions} /> : null}
    </div>
  );
};
