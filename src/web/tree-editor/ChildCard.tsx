import { useDraggable, useDroppable } from "@dnd-kit/core";

import type { Node } from "../../core/trees/index";

import { DragHandle } from "../frame/index";

import { focusAddress } from "./focus";
import { TextField } from "./NodeFields";
import { TallyMarks } from "./TallyMarks";
import type { NodeActions } from "./use-tree-editor";

/** A strip between cards; a card dropped here lands at this place. */
export const DropGap = ({ dropId }: { readonly dropId: string }) => {
  const drop = useDroppable({ id: dropId });
  return <div ref={drop.setNodeRef} className={drop.isOver ? "drop-gap drop-over" : "drop-gap"} />;
};

interface ChildCardProps {
  readonly node: Node;
  readonly actions: NodeActions;
}

/** One child of the Node in focus; its name opens it. */
export const ChildCard = ({ node, actions }: ChildCardProps) => {
  const tally = actions.tallies?.get(node.id);
  const drag = useDraggable({ id: node.id });
  return (
    <div
      className="card container display-flex-column gap-small"
      ref={drag.setNodeRef}
      style={drag.isDragging ? { opacity: 0.5 } : undefined}
    >
      <div className="card-header">
        <DragHandle label={`Drag ${node.name}`} drag={drag} />
        <a className="link flex-child-grow" href={focusAddress(node.id)}>
          {node.name}
        </a>
        {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
      </div>
      <TextField node={node} actions={actions} />
    </div>
  );
};
