import { useDraggable } from "@dnd-kit/core";

import { isLeaf, type Place, type Tree } from "../../core/trees/index";

import { DragHandle, Icon } from "../frame/index";

import { focusAddress } from "./focus";
import { NameField, TextField, WordLimitField, WordWeightField } from "./NodeFields";
import { TallyMarks } from "./TallyMarks";
import type { NodeActions } from "./use-tree-editor";

/** The list a Tree is found on. */
export const listPathOf = (tree: Tree): string => (tree.kind === "story" ? "/stories" : "/templates");

const typeOf = (tree: Tree, place: Place): string => {
  if (place.parent === undefined) return "Root";
  return isLeaf(tree.kind, place) ? "Leaf" : "Branch";
};

interface FocusedNodeProps {
  readonly place: Place;
  readonly actions: NodeActions;
  /** Archive the Story, or restore it from the Archive. */
  readonly onToggleArchive: () => void;
}

// A Story Root's Word limit, or a Template Node's Word weight.
const NumberField = ({ place, actions }: Pick<FocusedNodeProps, "place" | "actions">) => {
  const { tree } = actions;
  const isRoot = place.parent === undefined;
  if (isRoot && tree.kind === "story") {
    return (
      <div className="card-header">
        <span className="card-description">Word limit</span>
        <WordLimitField tree={tree} edit={actions.edit} />
      </div>
    );
  }
  if (isRoot || tree.kind === "story") return null;
  return (
    <div className="card-header">
      <span className="card-description">Word weight</span>
      <WordWeightField node={place.node} edit={actions.edit} />
    </div>
  );
};

// The way back, and a Story Root's way into the Archive.
const FocusIcons = ({ place, actions, onToggleArchive }: FocusedNodeProps) => {
  const { tree } = actions;
  const { parent } = place;
  const isStoryRoot = parent === undefined && tree.kind === "story";
  return (
    <div className="display-flex-column gap-small padding-small">
      <a
        className="icon display-inline-block"
        href={parent === undefined ? listPathOf(tree) : focusAddress(parent.id)}
        aria-label="Back"
      >
        <Icon name="back" />
      </a>
      {isStoryRoot ? (
        <button className="icon" type="button" aria-label={tree.archived ? "Restore" : "Archive"} onClick={onToggleArchive}>
          <Icon name={tree.archived ? "restore" : "archive"} />
        </button>
      ) : null}
    </div>
  );
};

/** The Node in focus: its icons, name, marks, and text. */
export const FocusedNode = ({ place, actions, onToggleArchive }: FocusedNodeProps) => {
  const { node } = place;
  const tally = actions.tallies?.get(node.id);
  const drag = useDraggable({ id: node.id });
  return (
    <section
      className="card container display-flex"
      aria-label={node.name}
      ref={drag.setNodeRef}
      style={drag.isDragging ? { opacity: 0.5 } : undefined}
    >
      <FocusIcons place={place} actions={actions} onToggleArchive={onToggleArchive} />
      <div className="display-flex-column gap-small flex-child-grow">
        <div className="card-header">
          <DragHandle label={`Drag ${node.name}`} drag={drag} />
          <NameField node={node} edit={actions.edit} />
          <span className="card-description">{typeOf(actions.tree, place)}</span>
          {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
        </div>
        <TextField node={node} actions={actions} />
        <NumberField place={place} actions={actions} />
      </div>
    </section>
  );
};
