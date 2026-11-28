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
import { useCallback, useState } from "react";

import { placeOf, type Node } from "../../core/trees/index";
import { ConfirmModal, NotFound, WriterPage } from "../frame/index";

import { Icon } from "./icons";
import { BIN_ID, moveForDrop } from "./moves";
import { NodeItem } from "./NodeItem";
import { useTreeEditor, type ApplyEdit, type EditorState } from "./use-tree-editor";

// The bin measures zero until a drag shows it.
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

// The bin shows only while a Node is dragged.
const Bin = ({ isShown }: { readonly isShown: boolean }) => {
  const drop = useDroppable({ id: BIN_ID });
  return (
    <div ref={drop.setNodeRef} className={isShown ? "trash-zone container" : "display-none"} aria-label="Bin">
      <Icon name="bin" />
    </div>
  );
};

interface EditorProps {
  readonly ready: Extract<EditorState, { status: "ready" }>;
  readonly edit: ApplyEdit;
}

const Editor = ({ ready, edit }: EditorProps) => {
  const { tree } = ready;
  const [dragged, setDragged] = useState<Node>();
  const [doomed, setDoomed] = useState<Node>();
  const [heldDrafts, setHeldDrafts] = useState(0);
  const holdDraft = useCallback((change: 1 | -1) => setHeldDrafts((held) => held + change), []);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }));

  const drop = (event: DragEndEvent) => {
    setDragged(undefined);
    const nodeId = String(event.active.id);
    const targetId = event.over === null ? undefined : String(event.over.id);
    if (targetId === BIN_ID) {
      setDoomed(placeOf(tree, nodeId)?.node);
      return;
    }
    const move = targetId === undefined ? undefined : moveForDrop(tree, nodeId, targetId);
    if (move !== undefined) edit(move);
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
      onDragStart={(event) => setDragged(placeOf(tree, String(event.active.id))?.node)}
      onDragEnd={drop}
      onDragCancel={() => setDragged(undefined)}
    >
      <aside className="sidebar container">
        <ul className="list">
          <li className="list-item">
            <a className="link" href="/templates">
              Templates
            </a>
          </li>
        </ul>
        <Bin isShown={dragged !== undefined} />
      </aside>
      <main className="page container">
        <p className="page-meta" role="status">
          {ready.unsavedEdits + heldDrafts > 0 ? "Saving…" : "Saved"}
        </p>
        {ready.problem === undefined ? null : <p role="alert">{ready.problem}</p>}
        <ul className="list" key={ready.loadCount} aria-label={tree.root.name}>
          <NodeItem node={tree.root} isRoot actions={{ tree, edit, askDelete: setDoomed, holdDraft }} />
        </ul>
      </main>
      <DragOverlay>{dragged === undefined ? null : <div className="card container">{dragged.name}</div>}</DragOverlay>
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
  const { state, edit } = useTreeEditor(treeId);
  if (state.status === "ready") {
    return <Editor ready={state} edit={edit} />;
  }
  if (state.status === "missing") {
    return <NotFound />;
  }
  return (
    <main className="page container">
      {state.status === "failed" ? <p role="alert">Couldn&apos;t load this Template. Reload the page.</p> : null}
    </main>
  );
};

/** The tree editor for one Template. */
export const TreeEditorPage = ({ treeId }: { readonly treeId: string }) => (
  <WriterPage>
    <LoadedEditor treeId={treeId} />
  </WriterPage>
);
