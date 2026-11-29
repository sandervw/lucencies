import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useEffect, useMemo, useState } from "react";

import { listTemplateBranches } from "../api-client/index";
import { isLeaf, placeOf, talliesOf, type Place, type Tree } from "../../core/trees/index";
import {
  CREATE_ID,
  ConfirmModal,
  EMPTY_DRAFT,
  NotFound,
  RightSidebar,
  WriterPage,
  nameOfDraft,
  shelvedOf,
  type CreatedType,
  type Shelved,
} from "../frame/index";

import { ChildCard, DropGap } from "./ChildCard";
import { EditorSidebar } from "./EditorSidebar";
import { useFocusedId } from "./focus";
import { FocusedNode } from "./FocusedNode";
import { END_ID, LIST_ID, beforeId } from "./moves";
import { useFocusChanges } from "./use-focus-changes";
import { useTreeEditor, type NodeActions, type TreeEditor } from "./use-tree-editor";

// The bin measures zero until a drag shows it.
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

// A Story's shelf: every Node under the Roots of the Writer's Templates.
const useShelf = (isStory: boolean): readonly Shelved[] => {
  const [shelf, setShelf] = useState<readonly Shelved[]>([]);
  useEffect(() => {
    if (!isStory) return;
    // Without the shelf the Story still edits; the console says why.
    listTemplateBranches().then(
      (branches) => setShelf(branches.map(({ id, templateId, name, text }) => ({ templateId, nodeId: id, name, text }))),
      (error: unknown) => console.error("Couldn't load the Template shelf", error),
    );
  }, [isStory]);
  return shelf;
};

interface ChildListProps {
  readonly place: Place;
  readonly actions: NodeActions;
}

// The children as cards; the whole list takes a drop.
const ChildList = ({ place, actions }: ChildListProps) => {
  const drop = useDroppable({ id: LIST_ID });
  const { children } = place.node;
  const isEmptyShown = children.length === 0 && !isLeaf(actions.tree.kind, place);
  return (
    <ul className="list flex-child-grow" aria-label={`Under ${place.node.name}`} ref={drop.setNodeRef}>
      {isEmptyShown ? (
        <li role="presentation" className="card-description list-item">
          This node has no branches or leaves.
        </li>
      ) : null}
      {children.map((child) => (
        <li key={child.id} aria-label={child.name}>
          <DropGap dropId={beforeId(child.id)} />
          <ChildCard node={child} actions={actions} />
        </li>
      ))}
      {children.length === 0 ? null : (
        <li role="presentation">
          <DropGap dropId={END_ID} />
        </li>
      )}
    </ul>
  );
};

interface DraggedCardProps {
  readonly draggedId: string;
  readonly tree: Tree;
  readonly shelf: readonly Shelved[];
  /** The name the create card gives its Node. */
  readonly createdName: string;
}

// What follows the pointer: the dragged card's name.
const DraggedCard = ({ draggedId, tree, shelf, createdName }: DraggedCardProps) => {
  const shelvedId = shelvedOf(draggedId)?.nodeId;
  const shelvedName = shelf.find((shelved) => shelved.nodeId === shelvedId)?.name;
  const name = draggedId === CREATE_ID ? createdName : (placeOf(tree, draggedId)?.node.name ?? shelvedName);
  return name === undefined ? null : <div className="card container">{name}</div>;
};

const deleteQuestion = (tree: Tree, focus: Place): string =>
  focus.parent === undefined
    ? `Delete the ${tree.kind === "story" ? "Story" : "Template"} "${focus.node.name}"? This cannot be undone.`
    : `Delete "${focus.node.name}" and everything under it?`;

interface EditorProps {
  readonly ready: Extract<TreeEditor["state"], { status: "ready" }>;
  readonly editor: TreeEditor;
}

const Editor = ({ ready, editor }: EditorProps) => {
  const { tree } = ready;
  const isStory = tree.kind === "story";
  const createdType: CreatedType = isStory ? "leaf" : "branch";
  const shelf = useShelf(isStory);
  const tallies = useMemo(() => (isStory ? talliesOf(tree) : undefined), [isStory, tree]);
  // An address naming no Node shows the Root.
  const focus = placeOf(tree, useFocusedId()) ?? { node: tree.root, parent: undefined, level: 1 };
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [draggedId, setDraggedId] = useState("");
  const changes = useFocusChanges({ tree, focus, editor, draft, createdType });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }));
  const problem = changes.problem ?? ready.problem;

  const drop = (event: DragEndEvent) => {
    setDraggedId("");
    if (event.over !== null) changes.drop(String(event.active.id), String(event.over.id));
  };

  const actions: NodeActions = { tree, edit: editor.edit, writeText: editor.writeText, saveText: editor.saveText, tallies };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      measuring={MEASURING}
      onDragStart={(event) => setDraggedId(String(event.active.id))}
      onDragEnd={drop}
      onDragCancel={() => setDraggedId("")}
    >
      <EditorSidebar tree={tree} isBinShown={placeOf(tree, draggedId) !== undefined} />
      <main className="page container">
        <p className="page-meta" role="status">
          {editor.isSaving ? "Saving…" : "Saved"}
        </p>
        {problem === undefined ? null : <p role="alert">{problem}</p>}
        <FocusedNode
          key={`${focus.node.id} ${ready.loadCount}`}
          place={focus}
          actions={actions}
          onToggleArchive={changes.toggleArchive}
        />
        <ChildList key={ready.loadCount} place={focus} actions={actions} />
      </main>
      <RightSidebar type={createdType} draft={draft} onChange={setDraft} shelf={shelf} />
      {/* The overlay flies back after a drop; it must not catch clicks. */}
      <DragOverlay style={{ pointerEvents: "none" }}>
        <DraggedCard draggedId={draggedId} tree={tree} shelf={shelf} createdName={nameOfDraft(draft, createdType)} />
      </DragOverlay>
      {changes.isAskingDelete ? (
        <ConfirmModal
          question={deleteQuestion(tree, focus)}
          confirmLabel="Delete"
          onConfirm={changes.deleteFocus}
          onCancel={changes.cancelDelete}
        />
      ) : null}
    </DndContext>
  );
};

const LoadedEditor = ({ treeId }: { readonly treeId: string }) => {
  const editor = useTreeEditor(treeId);
  const { state } = editor;
  if (state.status === "ready") {
    return <Editor ready={state} editor={editor} />;
  }
  if (state.status === "missing") {
    return <NotFound />;
  }
  return (
    <main className="page container">
      {state.status === "failed" ? <p role="alert">Couldn&apos;t load this page. Reload it.</p> : null}
    </main>
  );
};

/** The tree editor for one Template or Story. */
export const TreeEditorPage = ({ treeId }: { readonly treeId: string }) => (
  <WriterPage>
    <LoadedEditor treeId={treeId} />
  </WriterPage>
);
