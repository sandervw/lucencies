import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useState } from "react";

import type { Node } from "../../core/trees/index";

import { Icon } from "./icons";
import { beforeId, intoId } from "./moves";
import { NameField, NodeDetails, type NodeActions } from "./NodeDetails";

interface DropGapProps {
  readonly nodeId: string;
  readonly isDragged: boolean;
}

// The strip above a Node; a drop here lands just before it.
const DropGap = ({ nodeId, isDragged }: DropGapProps) => {
  const drop = useDroppable({ id: beforeId(nodeId), disabled: isDragged });
  return <div ref={drop.setNodeRef} className={drop.isOver ? "drop-gap drop-over" : "drop-gap"} />;
};

interface NodeItemProps {
  readonly node: Node;
  readonly isRoot: boolean;
  readonly actions: NodeActions;
}

/** One Node as a card: its header, details, and children below. */
export const NodeItem = ({ node, isRoot, actions }: NodeItemProps) => {
  const [isOpen, setOpen] = useState(false);
  const drag = useDraggable({ id: node.id, disabled: isRoot });
  // A dragged Node is no drop target for itself.
  const drop = useDroppable({ id: intoId(node.id), disabled: drag.isDragging });
  const add = () => actions.edit({ type: "add", parentId: node.id, nodeId: crypto.randomUUID() });

  return (
    <li aria-label={node.name} ref={drag.setNodeRef} style={drag.isDragging ? { opacity: 0.5 } : undefined}>
      {isRoot ? null : <DropGap nodeId={node.id} isDragged={drag.isDragging} />}
      <div className="card container">
        <div ref={drop.setNodeRef} className={drop.isOver ? "card-header drop-over" : "card-header"}>
          {isRoot ? null : (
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
          )}
          <button
            className={isOpen ? "icon expanded" : "icon"}
            type="button"
            aria-expanded={isOpen}
            aria-label={`Details of ${node.name}`}
            onClick={() => setOpen(!isOpen)}
          >
            <Icon name="chevron" />
          </button>
          <NameField node={node} edit={actions.edit} />
          <button className="icon" type="button" aria-label={`Add a branch under ${node.name}`} onClick={add}>
            <Icon name="add" />
          </button>
        </div>
        {isOpen ? <NodeDetails node={node} isRoot={isRoot} actions={actions} /> : null}
        {node.children.length === 0 ? null : (
          <ul className="list">
            {node.children.map((child) => (
              <NodeItem key={child.id} node={child} isRoot={false} actions={actions} />
            ))}
          </ul>
        )}
      </div>
    </li>
  );
};
