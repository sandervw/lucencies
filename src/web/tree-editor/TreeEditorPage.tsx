import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useEffect, useMemo, useState } from "react";

import { listTrees } from "../api-client/index";
import { isLeaf, placeOf, talliesOf, type Node, type Place, type TreeSummary } from "../../core/trees/index";
import { ConfirmModal, NotFound, WriterPage } from "../frame/index";

import { ChildCard } from "./ChildCard";
import { EditorSidebar } from "./EditorSidebar";
import { showNode, useFocusedId } from "./focus";
import { FocusedNode } from "./FocusedNode";
import { BIN_ID, moveForDrop, shelfId, templateAddForDrop } from "./moves";
import { useTreeEditor, type NodeActions, type TreeEditor } from "./use-tree-editor";

// The bin measures zero until a drag shows it.
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

// A Story's shelf of Templates; a Template's editor has none.
const useShelf = (isStory: boolean): readonly TreeSummary[] => {
  const [templates, setTemplates] = useState<readonly TreeSummary[]>([]);
  useEffect(() => {
    if (!isStory) return;
    // Without the shelf the Story still edits; the console says why.
    listTrees("templates").then(setTemplates, (error: unknown) => console.error("Couldn't load the Template shelf", error));
  }, [isStory]);
  return templates;
};

interface FocusViewProps {
  readonly place: Place;
  readonly actions: NodeActions;
}

// The Node in focus, then its children as a list of cards.
const FocusView = ({ place, actions }: FocusViewProps) => {
  const { node } = place;
  const isEmptyShown = node.children.length === 0 && !isLeaf(actions.tree.kind, place);
  return (
    <>
      <FocusedNode place={place} actions={actions} />
      {isEmptyShown ? <p className="card-description list-item">This node has no branches or leaves.</p> : null}
      <ul className="list" aria-label={`Under ${node.name}`}>
        {node.children.map((child) => (
          <ChildCard key={child.id} node={child} actions={actions} />
        ))}
      </ul>
    </>
  );
};

interface EditorProps {
  readonly ready: Extract<TreeEditor["state"], { status: "ready" }>;
  readonly editor: TreeEditor;
}

const Editor = ({ ready, editor }: EditorProps) => {
  const { tree } = ready;
  const { edit, addFromTemplate } = editor;
  const isStory = tree.kind === "story";
  const templates = useShelf(isStory);
  const tallies = useMemo(() => (isStory ? talliesOf(tree) : undefined), [isStory, tree]);
  // An address naming no Node shows the Root.
  const focus = placeOf(tree, useFocusedId()) ?? { node: tree.root, parent: undefined, level: 1 };
  const [draggedNode, setDraggedNode] = useState<Node>();
  const [draggedName, setDraggedName] = useState<string>();
  const [doomed, setDoomed] = useState<Node>();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }));

  const startDrag = (draggedId: string) => {
    const node = placeOf(tree, draggedId)?.node;
    const template = templates.find((shelved) => draggedId === shelfId(shelved.id));
    setDraggedNode(node);
    setDraggedName(node?.name ?? template?.name);
  };

  const endDrag = () => {
    setDraggedNode(undefined);
    setDraggedName(undefined);
  };

  const drop = (event: DragEndEvent) => {
    endDrag();
    if (event.over === null) return;
    const draggedId = String(event.active.id);
    const targetId = String(event.over.id);
    const templateAdd = templateAddForDrop(draggedId, targetId);
    const node = placeOf(tree, draggedId)?.node;
    if (templateAdd !== undefined) {
      addFromTemplate(templateAdd);
    } else if (targetId === BIN_ID) {
      setDoomed(node);
    } else if (node !== undefined) {
      const move = moveForDrop(tree, draggedId, targetId);
      if (move !== undefined) edit(move);
    }
  };

  const confirmDelete = (node: Node) => {
    setDoomed(undefined);
    // Deleting the Node in focus shows its parent.
    if (node.id === focus.node.id && focus.parent !== undefined) showNode(focus.parent.id);
    edit({ type: "remove", nodeId: node.id });
  };

  const actions: NodeActions = {
    tree,
    edit,
    writeText: editor.writeText,
    saveText: editor.saveText,
    askDelete: setDoomed,
    tallies,
    templates,
    addFromTemplate,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      measuring={MEASURING}
      onDragStart={(event) => startDrag(String(event.active.id))}
      onDragEnd={drop}
      onDragCancel={endDrag}
    >
      <EditorSidebar tree={tree} templates={templates} isBinShown={draggedNode !== undefined} />
      <main className="page container">
        <p className="page-meta" role="status">
          {editor.isSaving ? "Saving…" : "Saved"}
        </p>
        {ready.problem === undefined ? null : <p role="alert">{ready.problem}</p>}
        <FocusView key={`${focus.node.id} ${ready.loadCount}`} place={focus} actions={actions} />
      </main>
      {/* The overlay flies back after a drop; it must not catch clicks. */}
      <DragOverlay style={{ pointerEvents: "none" }}>
        {draggedName === undefined ? null : <div className="card container">{draggedName}</div>}
      </DragOverlay>
      {doomed === undefined ? null : (
        <ConfirmModal
          question={`Delete "${doomed.name}" and everything under it?`}
          confirmLabel="Delete"
          onConfirm={() => confirmDelete(doomed)}
          onCancel={() => setDoomed(undefined)}
        />
      )}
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
