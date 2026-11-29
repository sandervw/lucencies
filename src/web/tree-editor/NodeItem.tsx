import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useState } from "react";

import type { Fill, Node, Tally } from "../../core/trees/index";

import { Icon } from "../frame/index";

import { beforeId, intoId } from "./moves";
import { NodeDetails } from "./NodeDetails";
import { NameField } from "./NodeFields";
import type { ApplyEdit, NodeActions } from "./use-tree-editor";

interface DropGapProps {
  readonly nodeId: string;
  readonly isDragged: boolean;
}

// The strip above a Node; a drop here lands just before it.
const DropGap = ({ nodeId, isDragged }: DropGapProps) => {
  const drop = useDroppable({ id: beforeId(nodeId), disabled: isDragged });
  return <div ref={drop.setNodeRef} className={drop.isOver ? "drop-gap drop-over" : "drop-gap"} />;
};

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

// A Story Node's words, and its Done tick or mark.
const TallyMarks = ({ node, tally, edit }: TallyMarksProps) => (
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

interface NodeItemProps {
  readonly node: Node;
  readonly isRoot: boolean;
  readonly actions: NodeActions;
}

type Drag = ReturnType<typeof useDraggable>;

// Every Node but the Root drags by this handle.
const DragHandle = ({ node, drag }: { readonly node: Node; readonly drag: Drag }) => (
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
);

interface NodeHeaderProps extends NodeItemProps {
  readonly drag: Drag;
  readonly isOpen: boolean;
  readonly toggle: () => void;
}

// A Node's handle, name, marks, and add button; also a drop target.
const NodeHeader = ({ node, isRoot, actions, drag, isOpen, toggle }: NodeHeaderProps) => {
  const tally = actions.tallies?.get(node.id);
  // A dragged Node is no drop target for itself.
  const drop = useDroppable({ id: intoId(node.id), disabled: drag.isDragging });
  const add = () => actions.edit({ type: "add", parentId: node.id, nodeId: crypto.randomUUID() });
  const addLabel = `Add a ${tally === undefined ? "branch" : "leaf"} under ${node.name}`;
  return (
    <div ref={drop.setNodeRef} className={drop.isOver ? "card-header drop-over" : "card-header"}>
      {isRoot ? null : <DragHandle node={node} drag={drag} />}
      <button
        className={isOpen ? "icon expanded" : "icon"}
        type="button"
        aria-expanded={isOpen}
        aria-label={`Details of ${node.name}`}
        onClick={toggle}
      >
        <Icon name="chevron" />
      </button>
      <NameField node={node} edit={actions.edit} />
      {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
      <button className="icon" type="button" aria-label={addLabel} onClick={add}>
        <Icon name="add" />
      </button>
    </div>
  );
};

/** One Node as a card: its header, details, and children below. */
export const NodeItem = ({ node, isRoot, actions }: NodeItemProps) => {
  // A Story opens on its writing: every Leaf starts open.
  const [isOpen, setOpen] = useState(actions.tallies?.get(node.id)?.isLeaf === true);
  const drag = useDraggable({ id: node.id, disabled: isRoot });
  return (
    <li aria-label={node.name} ref={drag.setNodeRef} style={drag.isDragging ? { opacity: 0.5 } : undefined}>
      {isRoot ? null : <DropGap nodeId={node.id} isDragged={drag.isDragging} />}
      <div className="card container">
        <NodeHeader node={node} isRoot={isRoot} actions={actions} drag={drag} isOpen={isOpen} toggle={() => setOpen(!isOpen)} />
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
