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
import { useCallback, useEffect, useMemo, useState } from "react";

import { listTrees } from "../api-client/index";
import { placeOf, talliesOf, type Node, type TreeSummary } from "../../core/trees/index";
import { ConfirmModal, NotFound, WriterPage } from "../frame/index";

import { EditorSidebar } from "./EditorSidebar";
import { BIN_ID, moveForDrop, shelfId, templateAddForDrop } from "./moves";
import { NodeItem } from "./NodeItem";
import { useTreeEditor, type ApplyEdit, type AddFromTemplate, type EditorState } from "./use-tree-editor";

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

interface EditorProps {
  readonly ready: Extract<EditorState, { status: "ready" }>;
  readonly edit: ApplyEdit;
  readonly addFromTemplate: AddFromTemplate;
}

const Editor = ({ ready, edit, addFromTemplate }: EditorProps) => {
  const { tree } = ready;
  const isStory = tree.kind === "story";
  const templates = useShelf(isStory);
  const tallies = useMemo(() => (isStory ? talliesOf(tree) : undefined), [isStory, tree]);
  const [draggedNode, setDraggedNode] = useState<Node>();
  const [draggedName, setDraggedName] = useState<string>();
  const [doomed, setDoomed] = useState<Node>();
  const [heldDrafts, setHeldDrafts] = useState(0);
  const holdDraft = useCallback((change: 1 | -1) => setHeldDrafts((held) => held + change), []);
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
    edit({ type: "remove", nodeId: node.id });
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
          {ready.unsavedEdits + heldDrafts > 0 ? "Saving…" : "Saved"}
        </p>
        {ready.problem === undefined ? null : <p role="alert">{ready.problem}</p>}
        <ul className="list" key={ready.loadCount} aria-label={tree.root.name}>
          <NodeItem
            node={tree.root}
            isRoot
            actions={{ tree, edit, askDelete: setDoomed, holdDraft, tallies, templates, addFromTemplate }}
          />
        </ul>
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
  const { state, edit, addFromTemplate } = useTreeEditor(treeId);
  if (state.status === "ready") {
    return <Editor ready={state} edit={edit} addFromTemplate={addFromTemplate} />;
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
