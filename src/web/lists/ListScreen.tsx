// The screen the Templates, Stories, and Archive lists share.

import { useDroppable } from "@dnd-kit/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { describeProblem, editorPath, sendEdit } from "../api-client/index";
import {
  TREE_KIND_NAMES,
  archiveMoveOf,
  type ArchiveMove,
  type NewTree,
  type TemplateNode,
  type TreeSummary,
} from "../../core/trees/index";
import {
  ARCHIVE_ID,
  ArchiveArea,
  BIN_ID,
  Bin,
  CarryArea,
  ConfirmModal,
  DoneLabel,
  LandingSpot,
  LeftSidebar,
  RightSidebar,
  SavedText,
  deleteQuestionOf,
  doneCardClass,
  requestArchiveMove,
  requestDelete,
  shelvedOf,
  useCarriedCard,
  useCarrying,
} from "../frame/index";

import type { TreeList } from "./use-tree-list";

const LIST_ID = "list";

interface TreeCardProps {
  readonly tree: TreeSummary;
  readonly list: TreeList;
}

// One Tree: its name opens it; its Root's text is edited here.
const TreeCard = ({ tree, list }: TreeCardProps) => {
  const card = useCarriedCard(tree.id, tree.name);
  const save = (text: string) => {
    sendEdit(tree.id, { type: "setText", nodeId: tree.rootId, text }).catch((error: unknown) =>
      list.showProblem(describeProblem(error, "Couldn't save the text. Try again.")),
    );
  };
  return (
    <li aria-label={tree.name} ref={card.setNodeRef}>
      <div className={doneCardClass(card.className, tree)}>
        <div className="card-header">
          {card.grip}
          <a className="link" href={editorPath(tree)}>
            {tree.name}
          </a>
          <DoneLabel marked={tree} />
        </div>
        <SavedText label={`Text of ${tree.name}`} text={tree.text} onSave={save} />
      </div>
    </li>
  );
};

interface DropListProps {
  readonly title: string;
  /** Whether a new card is carried, so its landing spot shows. */
  readonly isSpotShown: boolean;
  readonly children: ReactNode;
}

// The list itself; a new card lands at its top.
const DropList = ({ title, isSpotShown, children }: DropListProps) => {
  const drop = useDroppable({ id: LIST_ID });
  return (
    <ul className="list" aria-label={title} ref={drop.setNodeRef}>
      {isSpotShown ? (
        <li role="presentation">
          <LandingSpot dropId={LIST_ID} shape="landing" isOver={drop.isOver} />
        </li>
      ) : null}
      {children}
    </ul>
  );
};

// The name of a carried Tree or shelved Template.
function carriedNameOf(
  carriedId: string | undefined,
  trees: readonly TreeSummary[],
  shelf: readonly TemplateNode[],
): string | undefined {
  const shelvedId = shelvedOf(carriedId ?? "")?.nodeId;
  const tree = trees.find((other) => other.id === carriedId);
  return tree?.name ?? shelf.find((templateNode) => templateNode.nodeId === shelvedId)?.name;
}

interface ListScreenProps {
  /** The plural the list goes by: Templates, Stories, or Archive. */
  readonly title: string;
  readonly list: TreeList;
  readonly tools?: ReactNode;
  /** The Templates a drop on the list starts a Story from. */
  readonly shelf: readonly TemplateNode[];
}

/** A titled box of Tree cards between its two sidebars. */
export const ListScreen = ({ title, list, tools, shelf }: ListScreenProps) => {
  const [doomed, setDoomed] = useState<TreeSummary>();
  const trees = list.trees ?? [];
  const { kind } = list.contents;
  // Archive on Stories, restore on the Archive.
  const archiveMove = archiveMoveOf(list.contents);
  const createFailure = `Couldn't create the ${TREE_KIND_NAMES[kind].one}. Try again.`;

  const remove = async (tree: TreeSummary) => {
    setDoomed(undefined);
    const problem = await requestDelete(tree);
    if (problem !== undefined) list.showProblem(problem);
    list.reload();
  };

  const moveBetweenLists = async (tree: TreeSummary, move: ArchiveMove) => {
    list.showProblem(await requestArchiveMove(tree.id, move));
    list.reload();
  };

  const landTree = (tree: TreeSummary, targetId: string) => {
    if (targetId === BIN_ID) setDoomed(tree);
    if (targetId === ARCHIVE_ID && archiveMove !== undefined) void moveBetweenLists(tree, archiveMove);
  };

  const land = (cardId: string, targetId: string, createdName: string) => {
    const tree = trees.find((other) => other.id === cardId);
    if (tree !== undefined) {
      landTree(tree, targetId);
      return;
    }
    if (targetId !== LIST_ID) return;
    const shelved = shelvedOf(cardId);
    const blank: NewTree = { from: "blank", kind, name: createdName };
    const start: NewTree = shelved === undefined ? blank : { from: "template", templateId: shelved.templateId };
    void list.create(start, createFailure);
  };

  const carrying = useCarrying(land, "root");
  const { carriedId } = carrying;
  const isTreeCarried = trees.some((tree) => tree.id === carriedId);
  const carriedMove = isTreeCarried ? archiveMove : undefined;
  const carriedName = carriedNameOf(carriedId, trees, shelf);

  return (
    <CarryArea carrying={carrying} carriedName={carriedName} isBinnable={isTreeCarried} archiveMove={carriedMove}>
      <LeftSidebar>
        <ArchiveArea />
        <Bin />
      </LeftSidebar>
      <main className="page">
        <div className="card container">
          <h1 className="page-title">{title}</h1>
          {tools}
          {list.problem === undefined ? null : <p role="alert">{list.problem}</p>}
          <DropList title={title} isSpotShown={carriedId !== undefined && !isTreeCarried}>
            {trees.map((tree) => (
              <TreeCard key={tree.id} tree={tree} list={list} />
            ))}
          </DropList>
        </div>
      </main>
      <RightSidebar shelf={shelf} />
      {doomed === undefined ? null : (
        <ConfirmModal
          question={deleteQuestionOf(doomed.kind, doomed.name)}
          onConfirm={() => void remove(doomed)}
          onCancel={() => setDoomed(undefined)}
        />
      )}
    </CarryArea>
  );
};
