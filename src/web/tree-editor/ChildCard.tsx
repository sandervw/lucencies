import { useDraggable, useDroppable } from "@dnd-kit/core";

import { isLeaf, type Node, type Place } from "../../core/trees/index";

import { DragHandle, LandingSpot, useCarriedClass, useCarry } from "../frame/index";

import { focusAddress } from "./focus";
import { END_ID, LIST_ID, beforeId } from "./moves";
import { TextField } from "./NodeFields";
import { TallyMarks } from "./TallyMarks";
import type { NodeActions } from "./use-tree-editor";

// A seam between cards; a card placed here lands at this place.
const Seam = ({ dropId }: { readonly dropId: string }) => {
  const drop = useDroppable({ id: dropId });
  return <LandingSpot dropId={dropId} shape="seam" isOver={drop.isOver} setDropNode={drop.setNodeRef} />;
};

interface ChildCardProps {
  readonly node: Node;
  readonly actions: NodeActions;
}

/** One child of the Node in focus; its name opens it. */
export const ChildCard = ({ node, actions }: ChildCardProps) => {
  const tally = actions.tallies?.get(node.id);
  const drag = useDraggable({ id: node.id });
  const carried = useCarriedClass(node.id);
  return (
    <div className={`card container display-flex-column gap-small${carried}`} ref={drag.setNodeRef}>
      <div className="card-header">
        <DragHandle label={`Drag ${node.name}`} cardId={node.id} drag={drag} />
        <a className="link flex-child-grow" href={focusAddress(node.id)}>
          {node.name}
        </a>
        {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
      </div>
      <TextField node={node} actions={actions} />
    </div>
  );
};

interface ChildListProps {
  readonly place: Place;
  readonly actions: NodeActions;
}

/** The children as cards; a carried card shows where it may land. */
export const ChildList = ({ place, actions }: ChildListProps) => {
  const drop = useDroppable({ id: LIST_ID });
  const { carriedId } = useCarry();
  const { children } = place.node;
  // The Node in focus goes only to the bin.
  const isPlaceable = carriedId !== undefined && carriedId !== place.node.id;
  const isEmptyShown = children.length === 0 && !isLeaf(actions.tree.kind, place);
  return (
    // The scroll box wraps the drop target, so a drag scrolls it.
    <div className="list flex-child-grow">
      <ul className="list" aria-label={`Under ${place.node.name}`} ref={drop.setNodeRef}>
        {isEmptyShown ? (
          <li role="presentation" className="card container card-description">
            This node has no branches or leaves.
          </li>
        ) : null}
        {children.map((child) => (
          <li key={child.id} aria-label={child.name}>
            {isPlaceable ? <Seam dropId={beforeId(child.id)} /> : null}
            <ChildCard node={child} actions={actions} />
          </li>
        ))}
        {isPlaceable ? (
          <li role="presentation">
            <Seam dropId={END_ID} />
          </li>
        ) : null}
      </ul>
    </div>
  );
};
