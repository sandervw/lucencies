import { useDroppable } from "@dnd-kit/core";

import { isLeaf, type Place, type TreeKind } from "../../core/trees/index";

import { Icon } from "../frame/index";

import { focusAddress } from "./focus";
import { intoId } from "./moves";
import { NodeDetails } from "./NodeDetails";
import { NameField } from "./NodeFields";
import { TallyMarks } from "./TallyMarks";
import type { NodeActions } from "./use-tree-editor";

interface FocusedNodeProps {
  readonly place: Place;
  readonly actions: NodeActions;
}

const typeOf = (kind: TreeKind, place: Place): string => {
  if (place.parent === undefined) return "Root";
  return isLeaf(kind, place) ? "Leaf" : "Branch";
};

/** The Node in focus: its name, marks, text, and controls. */
export const FocusedNode = ({ place, actions }: FocusedNodeProps) => {
  const { node, parent } = place;
  const tally = actions.tallies?.get(node.id);
  // A drop here adds under the Node in focus.
  const drop = useDroppable({ id: intoId(node.id) });
  const add = () => actions.edit({ type: "add", parentId: node.id, nodeId: crypto.randomUUID() });
  const addLabel = `Add a ${tally === undefined ? "branch" : "leaf"} under ${node.name}`;
  return (
    <section className="card container display-flex-column gap-small" aria-label={node.name}>
      {parent === undefined ? null : (
        <a className="link card-description" href={focusAddress(parent.id)}>
          Back to {parent.name}
        </a>
      )}
      <div ref={drop.setNodeRef} className={drop.isOver ? "card-header drop-over" : "card-header"}>
        <NameField node={node} edit={actions.edit} />
        <span className="card-description">{typeOf(actions.tree.kind, place)}</span>
        {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
        <button className="icon" type="button" aria-label={addLabel} onClick={add}>
          <Icon name="add" />
        </button>
      </div>
      <NodeDetails node={node} isRoot={parent === undefined} actions={actions} />
    </section>
  );
};
