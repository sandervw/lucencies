import type { Node } from "../../core/trees/index";

import { TextField, WordLimitField, WordWeightField } from "./NodeFields";
import type { NodeActions } from "./use-tree-editor";

interface NodeControlProps {
  readonly node: Node;
  readonly actions: NodeActions;
}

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

/** A Node's text and weight; the Root's Word limit. */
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
        </div>
      )}
      {isStory && actions.templates.length > 0 ? <TemplatePicker node={node} actions={actions} /> : null}
    </div>
  );
};
