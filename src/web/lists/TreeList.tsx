// The pieces the Templates, Stories, and Archive lists share.

import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";

import {
  createTree,
  deleteTree,
  describeProblem,
  editorPath,
  listTrees,
  sendEdit,
  type ListName,
} from "../api-client/index";
import {
  createdNameOf,
  readStoryFile,
  readTemplateFile,
  type NewTree,
  type TreeKind,
  type TreeSummary,
} from "../../core/trees/index";
import {
  BIN_ID,
  Bin,
  CREATE_ID,
  ConfirmModal,
  DragHandle,
  EMPTY_DRAFT,
  RightSidebar,
  SavedText,
  shelvedOf,
  type Shelved,
} from "../frame/index";

const LIST_ID = "list";
const KIND_NAMES: Readonly<Record<TreeKind, string>> = { template: "Template", story: "Story" };
// The bin measures zero until a drag shows it.
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

/** One list of Trees, its problem line, and its changes. */
export interface TreeList {
  readonly trees: readonly TreeSummary[] | undefined;
  readonly problem: string | undefined;
  readonly showProblem: (problem: string | undefined) => void;
  readonly reload: () => void;
}

/** Load one list of the Writer's Trees. */
export const useTreeList = (list: ListName): TreeList => {
  const [trees, setTrees] = useState<readonly TreeSummary[]>();
  const [problem, showProblem] = useState<string>();
  const reload = useCallback(() => {
    listTrees(list).then(setTrees, (error: unknown) =>
      showProblem(describeProblem(error, "Couldn't load this list. Reload the page.")),
    );
  }, [list]);
  useEffect(reload, [reload]);
  return { trees, problem, showProblem, reload };
};

interface ToolProps {
  readonly kind: TreeKind;
  readonly list: TreeList;
}

/** Pick a Story file or Template file and import it. */
export const ImportButton = ({ kind, list }: ToolProps) => {
  const picker = useRef<HTMLInputElement>(null);
  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file === undefined) return;
    const text = await file.text();
    // The same file may be picked again after a refusal.
    input.value = "";
    const nextId = () => crypto.randomUUID();
    // Core reads the file here first, to refuse a bad one early.
    const read = kind === "story" ? readStoryFile({ fileName: file.name, text }, nextId) : readTemplateFile(text, nextId);
    if (!read.ok) {
      list.showProblem(read.reason);
      return;
    }
    try {
      await createTree({ from: "file", kind, fileName: file.name, text });
      list.showProblem(undefined);
      list.reload();
    } catch (error) {
      list.showProblem(describeProblem(error, "Couldn't import the file. Try again."));
    }
  };
  return (
    <>
      <button className="btn" type="button" onClick={() => picker.current?.click()}>
        Import
      </button>
      <input
        ref={picker}
        className="display-none"
        type="file"
        aria-label={`${KIND_NAMES[kind]} file to import`}
        accept={kind === "story" ? ".md,.markdown,.txt" : ".json"}
        onChange={(event) => void importFile(event)}
      />
    </>
  );
};

interface TreeCardProps {
  readonly tree: TreeSummary;
  readonly list: TreeList;
}

// One Tree: its name opens it; its Root's text is edited here.
const TreeCard = ({ tree, list }: TreeCardProps) => {
  const drag = useDraggable({ id: tree.id });
  const save = (text: string) => {
    sendEdit(tree.id, { type: "setText", nodeId: tree.rootId, text }).catch((error: unknown) =>
      list.showProblem(describeProblem(error, "Couldn't save the text. Try again.")),
    );
  };
  return (
    <li aria-label={tree.name} ref={drag.setNodeRef} style={drag.isDragging ? { opacity: 0.5 } : undefined}>
      <div className="card container display-flex-column gap-small">
        <div className="card-header">
          <DragHandle label={`Drag ${tree.name}`} drag={drag} />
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
  readonly children: ReactNode;
}

// The list itself; a create card or Template is dropped here.
const DropList = ({ title, children }: DropListProps) => {
  const drop = useDroppable({ id: LIST_ID });
  return (
    <ul className="list flex-child-grow" aria-label={title} ref={drop.setNodeRef}>
      {children}
    </ul>
  );
};

// The name the drag overlay shows.
function draggedNameOf(draggedId: string, trees: readonly TreeSummary[], shelf: readonly Shelved[]): string | undefined {
  const shelvedId = shelvedOf(draggedId)?.nodeId;
  const tree = trees.find((other) => other.id === draggedId);
  return tree?.name ?? shelf.find((shelved) => shelved.nodeId === shelvedId)?.name;
}

interface ListScreenProps {
  /** The plural the list goes by: Templates, Stories, or Archive. */
  readonly title: string;
  readonly list: TreeList;
  /** The kind of Tree the create card makes here. */
  readonly kind: TreeKind;
  readonly tools?: ReactNode;
  /** The left sidebar's links. */
  readonly side: ReactNode;
  /** The Templates a drop on the list starts a Story from. */
  readonly shelf: readonly Shelved[];
}

/** A list of Tree cards between its two sidebars. */
export const ListScreen = ({ title, list, kind, tools, side, shelf }: ListScreenProps) => {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [draggedId, setDraggedId] = useState<string>();
  const [doomed, setDoomed] = useState<TreeSummary>();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }));
  const trees = list.trees ?? [];
  const draggedTree = trees.find((tree) => tree.id === draggedId);
  const createdName = draggedId === CREATE_ID ? createdNameOf(draft.name, "root") : undefined;
  const draggedName = createdName ?? draggedNameOf(draggedId ?? "", trees, shelf);

  const create = async (start: NewTree, text: string) => {
    try {
      const tree = await createTree(start);
      if (text !== "") await sendEdit(tree.id, { type: "setText", nodeId: tree.root.id, text });
      list.showProblem(undefined);
    } catch (error) {
      list.showProblem(describeProblem(error, `Couldn't create the ${KIND_NAMES[kind]}. Try again.`));
    }
    list.reload();
  };

  const remove = async (tree: TreeSummary) => {
    setDoomed(undefined);
    try {
      await deleteTree(tree.id);
    } catch (error) {
      list.showProblem(describeProblem(error, `Couldn't delete the ${KIND_NAMES[tree.kind]}. Try again.`));
    }
    list.reload();
  };

  const drop = (event: DragEndEvent) => {
    setDraggedId(undefined);
    const targetId = event.over?.id;
    const droppedId = String(event.active.id);
    const tree = trees.find((other) => other.id === droppedId);
    if (tree !== undefined) {
      if (targetId === BIN_ID) setDoomed(tree);
      return;
    }
    if (targetId !== LIST_ID) return;
    const shelved = shelvedOf(droppedId);
    if (shelved === undefined) {
      void create({ from: "blank", kind, name: createdNameOf(draft.name, "root") }, draft.text);
    } else {
      void create({ from: "template", templateId: shelved.templateId }, "");
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      measuring={MEASURING}
      onDragStart={(event) => setDraggedId(String(event.active.id))}
      onDragEnd={drop}
      onDragCancel={() => setDraggedId(undefined)}
    >
      <aside className="sidebar">
        {side}
        <Bin isShown={draggedTree !== undefined} />
      </aside>
      <main className="page">
        <div className="card container display-flex-column gap-small">
          <h1 className="page-title">{title}</h1>
          {tools}
          {list.problem === undefined ? null : <p role="alert">{list.problem}</p>}
        </div>
        <DropList title={title}>
          {trees.map((tree) => (
            <TreeCard key={tree.id} tree={tree} list={list} />
          ))}
        </DropList>
      </main>
      <RightSidebar type="root" draft={draft} onChange={setDraft} shelf={shelf} />
      {/* The overlay flies back after a drop; it must not catch clicks. */}
      <DragOverlay style={{ pointerEvents: "none" }}>
        {draggedName === undefined ? null : <div className="card container">{draggedName}</div>}
      </DragOverlay>
      {doomed === undefined ? null : (
        <ConfirmModal
          question={`Delete the ${KIND_NAMES[doomed.kind]} "${doomed.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={() => void remove(doomed)}
          onCancel={() => setDoomed(undefined)}
        />
      )}
    </DndContext>
  );
};
