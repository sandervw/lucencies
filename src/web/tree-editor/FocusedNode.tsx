import { useDraggable } from "@dnd-kit/core";
import type { ReactNode } from "react";

import { isLeaf, type Place, type Tree } from "../../core/trees/index";

import { DragHandle, Icon, useCarriedClass } from "../frame/index";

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
  /** What a screen says in the card, above the Node. */
  readonly intro?: ReactNode;
  /** The Node's children, shown inside its card. */
  readonly children: ReactNode;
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
const FocusIcons = ({ place, actions, onToggleArchive }: Pick<FocusedNodeProps, "place" | "actions" | "onToggleArchive">) => {
  const { tree } = actions;
  const { parent } = place;
  const isStoryRoot = parent === undefined && tree.kind === "story";
  return (
    <>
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
    </>
  );
};

/** The Node in focus: icons, name, marks, text, then children. */
export const FocusedNode = ({ place, actions, onToggleArchive, intro, children }: FocusedNodeProps) => {
  const { node } = place;
  const tally = actions.tallies?.get(node.id);
  const drag = useDraggable({ id: node.id });
  const carried = useCarriedClass(node.id);
  return (
    <section className={`card container${carried}`} aria-label={node.name} ref={drag.setNodeRef}>
      {intro}
      <div className="card-header">
        <FocusIcons place={place} actions={actions} onToggleArchive={onToggleArchive} />
        <DragHandle label={`Drag ${node.name}`} cardId={node.id} drag={drag} />
        <NameField node={node} edit={actions.edit} />
        <span className="card-description">{typeOf(actions.tree, place)}</span>
        {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
      </div>
      <TextField node={node} actions={actions} />
      <NumberField place={place} actions={actions} />
      {children}
    </section>
  );
};
