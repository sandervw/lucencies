import { useDraggable } from "@dnd-kit/core";
import type { ReactNode } from "react";

import { listPathOf } from "../api-client/index";
import { isLeaf, isRoot, type Place, type Tree } from "../../core/trees/index";

import { DragHandle, Icon, useCarriedClass } from "../frame/index";

import { focusAddress } from "./focus";
import { NameField, TextField, WordLimitField, WordWeightField } from "./NodeFields";
import { StoryBadges } from "./StoryBadges";
import { TallyMarks } from "./TallyMarks";
import type { NodeActions } from "./use-tree-editor";

// A Branch in focus shows 6 lines; a Leaf fills the screen.
const FOCUSED_LINES = 6;

const typeOf = (tree: Tree, place: Place): string => {
  if (isRoot(place)) return "Root";
  return isLeaf(tree.kind, place) ? "Leaf" : "Branch";
};

interface FocusedNodeProps {
  readonly place: Place;
  readonly actions: NodeActions;
  /** What a screen says in the card, above the Node. */
  readonly intro?: ReactNode;
  /** The Node's children, shown inside its card. */
  readonly children: ReactNode;
}

// A Story Root's Word limit, or any other Node's Word weight.
const NumberField = ({ place, actions }: Pick<FocusedNodeProps, "place" | "actions">) => {
  const { tree } = actions;
  if (isRoot(place) && tree.kind === "story") {
    return (
      <div className="card-header">
        <span className="card-description">Word limit</span>
        <WordLimitField tree={tree} edit={actions.edit} />
      </div>
    );
  }
  if (isRoot(place)) return null;
  return (
    <div className="card-header">
      <span className="card-description">Word weight</span>
      <WordWeightField node={place.node} edit={actions.edit} />
    </div>
  );
};

/** The Node in focus: icons, name, marks, text, then children. */
export const FocusedNode = ({ place, actions, intro, children }: FocusedNodeProps) => {
  const { node, parent } = place;
  const tally = actions.tallies?.get(node.id);
  const drag = useDraggable({ id: node.id });
  const carried = useCarriedClass(node.id);
  return (
    <section className={`card container${carried}`} aria-label={node.name} ref={drag.setNodeRef}>
      {intro}
      <div className="card-header">
        <a
          className="icon display-inline-block"
          href={parent === undefined ? listPathOf(actions.tree.kind) : focusAddress(parent.id)}
          aria-label="Back"
        >
          <Icon name="back" />
        </a>
        <DragHandle label={`Drag ${node.name}`} cardId={node.id} drag={drag} />
        <NameField node={node} edit={actions.edit} writing={actions.writing} />
        <span className="card-description">{typeOf(actions.tree, place)}</span>
        {tally === undefined ? null : <TallyMarks node={node} tally={tally} edit={actions.edit} />}
      </div>
      <TextField
        key={node.id}
        node={node}
        actions={actions}
        lines={isLeaf(actions.tree.kind, place) ? "fill" : FOCUSED_LINES}
      />
      {isRoot(place) && actions.writing !== undefined ? <StoryBadges badges={actions.writing.badges} /> : null}
      <NumberField place={place} actions={actions} />
      {children}
    </section>
  );
};
