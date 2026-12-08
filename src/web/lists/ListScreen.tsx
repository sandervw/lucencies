// The screen the Templates, Stories, and Archive lists share.

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { createTree, deleteTree, describeProblem, editorPath, sendEdit } from "../api-client/index";
import {
  TREE_KIND_NAMES,
  createdNameOf,
  type ArchiveMove,
  type NewTree,
  type TemplateNode,
  type TreeKind,
  type TreeSummary,
} from "../../core/trees/index";
import {
  ARCHIVE_ID,
  ArchiveArea,
  BIN_ID,
  Bin,
  CREATE_ID,
  CarryArea,
  ConfirmModal,
  DragHandle,
  EMPTY_DRAFT,
  LandingSpot,
  LeftSidebar,
  RightSidebar,
  SavedText,
  shelvedOf,
  useCarriedClass,
  useCarrying,
  useNotices,
} from "../frame/index";

import type { TreeList } from "./use-tree-list";

const LIST_ID = "list";

interface TreeCardProps {
  readonly tree: TreeSummary;
  readonly list: TreeList;
}

// One Tree: its name opens it; its Root's text is edited here.
const TreeCard = ({ tree, list }: TreeCardProps) => {
  const drag = useDraggable({ id: tree.id });
  const carried = useCarriedClass(tree.id);
  const save = (text: string) => {
    sendEdit(tree.id, { type: "setText", nodeId: tree.rootId, text }).catch((error: unknown) =>
      list.showProblem(describeProblem(error, "Couldn't save the text. Try again.")),
    );
  };
  return (
    <li aria-label={tree.name} ref={drag.setNodeRef}>
      <div className={`card container${carried}`}>
        <div className="card-header">
          <DragHandle label={`Drag ${tree.name}`} cardId={tree.id} drag={drag} />
          <a className="link" href={editorPath(tree)}>
            {tree.name}
          </a>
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
  /** The kind of Tree the create card makes here. */
  readonly kind: TreeKind;
  readonly tools?: ReactNode;
  /** What the archive area does with this list's Stories. */
  readonly archiveMove?: ArchiveMove;
  /** The Templates a drop on the list starts a Story from. */
  readonly shelf: readonly TemplateNode[];
}

/** A titled box of Tree cards between its two sidebars. */
export const ListScreen = ({ title, list, kind, tools, archiveMove, shelf }: ListScreenProps) => {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [doomed, setDoomed] = useState<TreeSummary>();
  const { refresh } = useNotices();
  const trees = list.trees ?? [];

  const create = async (start: NewTree, text: string) => {
    try {
      const tree = await createTree(start);
      if (text !== "") await sendEdit(tree.id, { type: "setText", nodeId: tree.root.id, text });
      list.showProblem(undefined);
      // A new Tree may earn an achievement.
      refresh();
    } catch (error) {
      list.showProblem(describeProblem(error, `Couldn't create the ${TREE_KIND_NAMES[kind].one}. Try again.`));
    }
    list.reload();
  };

  const remove = async (tree: TreeSummary) => {
    setDoomed(undefined);
    try {
      await deleteTree(tree.id);
    } catch (error) {
      list.showProblem(describeProblem(error, `Couldn't delete the ${TREE_KIND_NAMES[tree.kind].one}. Try again.`));
    }
    list.reload();
  };

  // Archive on Stories, restore on the Archive.
  const moveBetweenLists = async (tree: TreeSummary, move: ArchiveMove) => {
    try {
      await sendEdit(tree.id, { type: move });
      list.showProblem(undefined);
    } catch (error) {
      list.showProblem(describeProblem(error, "Couldn't move the Story. Try again."));
    }
    list.reload();
  };

  const landTree = (tree: TreeSummary, targetId: string) => {
    if (targetId === BIN_ID) setDoomed(tree);
    if (targetId === ARCHIVE_ID && archiveMove !== undefined) void moveBetweenLists(tree, archiveMove);
  };

  const land = (cardId: string, targetId: string) => {
    const tree = trees.find((other) => other.id === cardId);
    if (tree !== undefined) {
      landTree(tree, targetId);
      return;
    }
    if (targetId !== LIST_ID) return;
    const shelved = shelvedOf(cardId);
    if (shelved === undefined) {
      void create({ from: "blank", kind, name: createdNameOf(draft.name, "root") }, draft.text);
    } else {
      void create({ from: "template", templateId: shelved.templateId }, "");
    }
  };

  const carrying = useCarrying(land);
  const { carriedId } = carrying;
  const isTreeCarried = trees.some((tree) => tree.id === carriedId);
  const carriedMove = isTreeCarried ? archiveMove : undefined;
  const createdName = carriedId === CREATE_ID ? createdNameOf(draft.name, "root") : undefined;
  const carriedName = createdName ?? carriedNameOf(carriedId, trees, shelf);

  return (
    <CarryArea carrying={carrying} carriedName={carriedName} isBinnable={isTreeCarried} archiveMove={carriedMove}>
      <LeftSidebar>
        <ArchiveArea move={carriedMove} />
        <Bin isShown={isTreeCarried} />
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
      <RightSidebar type="root" draft={draft} onChange={setDraft} shelf={shelf} />
      {doomed === undefined ? null : (
        <ConfirmModal
          question={`Delete the ${TREE_KIND_NAMES[doomed.kind].one} "${doomed.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={() => void remove(doomed)}
          onCancel={() => setDoomed(undefined)}
        />
      )}
    </CarryArea>
  );
};
