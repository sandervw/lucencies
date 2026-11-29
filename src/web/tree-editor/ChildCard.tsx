import { useDraggable, useDroppable } from "@dnd-kit/core";

import type { Node } from "../../core/trees/index";

import { Icon } from "../frame/index";

import { focusAddress } from "./focus";
import { beforeId, intoId } from "./moves";
import { NameField, TextField } from "./NodeFields";
import { TallyMarks } from "./TallyMarks";
import type { NodeActions } from "./use-tree-editor";

interface DropGapProps {
  readonly nodeId: string;
  readonly isDragged: boolean;
}

// The strip above a card; a drop here lands just before it.
const DropGap = ({ nodeId, isDragged }: DropGapProps) => {
  const drop = useDroppable({ id: beforeId(nodeId), disabled: isDragged });
  return <div ref={drop.setNodeRef} className={drop.isOver ? "drop-gap drop-over" : "drop-gap"} />;
};

interface ChildCardProps {
  readonly node: Node;
  readonly actions: NodeActions;
}

/** One child of the Node in focus; its arrow opens it. */
export const ChildCard = ({ node, actions }: ChildCardProps) => {
  const tally = actions.tallies?.get(node.id);
  const drag = useDraggable({ id: node.id });
  // A dragged Node is no drop target for itself.
  const drop = useDroppable({ id: intoId(node.id), disabled: drag.isDragging });
  return (
    <li aria-label={node.name} ref={drag.setNodeRef} style={drag.isDragging ? { opacity: 0.5 } : undefined}>
      <DropGap nodeId={node.id} isDragged={drag.isDragging} />
      <div className="card container display-flex-column gap-small">
        <div ref={drop.setNodeRef} className={drop.isOver ? "card-header drop-over" : "card-header"}>
          <button
            className="icon"
            type="button"
            aria-label={`Drag ${node.name}`}
            style={{ cursor: "grab", touchAction: "none" }}
            {...drag.listeners}
            {...drag.attributes}
          >
            <Icon name="drag" />
          </button>
          <NameField node={node} edit={actions.edit} />
          {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
          <a className="icon display-inline-block" href={focusAddress(node.id)} aria-label={`Open ${node.name}`}>
            <Icon name="chevron" />
          </a>
        </div>
        <TextField node={node} actions={actions} />
      </div>
    </li>
  );
};
