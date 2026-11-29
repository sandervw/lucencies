// The pieces the Templates, Stories, and Archive lists share.

import { DndContext, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";

import { createTree, deleteTree, describeProblem, editorPath, listTrees, type ListName } from "../api-client/index";
import {
  NAME_LENGTH_CAP,
  readStoryFile,
  readTemplateFile,
  type TreeKind,
  type TreeSummary,
} from "../../core/trees/index";
import { ConfirmModal, Icon } from "../frame/index";

const ZONE_ID = "zone";
const KIND_NAMES: Readonly<Record<TreeKind, string>> = { template: "Template", story: "Story" };

/** One list of Trees, its problem line, and its changes. */
export interface TreeList {
  readonly trees: readonly TreeSummary[] | undefined;
  readonly problem: string | undefined;
  readonly showProblem: (problem: string | undefined) => void;
  readonly reload: () => void;
  /** Run an action on a Tree, then take it off the list. */
  readonly takeOff: (tree: TreeSummary, action: () => Promise<unknown>, fallback: string) => Promise<void>;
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
  const takeOff: TreeList["takeOff"] = async (tree, action, fallback) => {
    try {
      await action();
      setTrees((current) => current?.filter((other) => other.id !== tree.id));
    } catch (error) {
      showProblem(describeProblem(error, fallback));
    }
  };
  return { trees, problem, showProblem, reload, takeOff };
};

interface ToolProps {
  readonly kind: TreeKind;
  readonly list: TreeList;
}

/** Name a new Tree, create it, and open its editor. */
export const NewTreeForm = ({ kind, list }: ToolProps) => {
  const [name, setName] = useState("");
  const label = `New ${KIND_NAMES[kind]} name`;
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      window.location.assign(editorPath(await createTree({ from: "blank", kind, name })));
    } catch (error) {
      list.showProblem(describeProblem(error, `Couldn't create the ${KIND_NAMES[kind]}. Try again.`));
    }
  };
  return (
    <form className="display-flex gap-small" onSubmit={create}>
      <input
        className="input-stretch"
        aria-label={label}
        placeholder={label}
        required
        maxLength={NAME_LENGTH_CAP}
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      <button className="btn" type="submit">
        Create
      </button>
    </form>
  );
};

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

/** A button that deletes a Tree once the Writer confirms. */
export const DeleteButton = ({ tree, list }: { readonly tree: TreeSummary; readonly list: TreeList }) => {
  const [isAsking, setAsking] = useState(false);
  const kindName = KIND_NAMES[tree.kind];
  const confirm = () => {
    setAsking(false);
    void list.takeOff(tree, () => deleteTree(tree.id), `Couldn't delete the ${kindName}. Try again.`);
  };
  return (
    <>
      <button className="btn-danger" type="button" onClick={() => setAsking(true)}>
        Delete
      </button>
      {isAsking ? (
        <ConfirmModal
          question={`Delete the ${kindName} "${tree.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={confirm}
          onCancel={() => setAsking(false)}
        />
      ) : null}
    </>
  );
};

interface TreeRowProps {
  readonly tree: TreeSummary;
  readonly isDraggable: boolean;
  readonly children: ReactNode;
}

const TreeRow = ({ tree, isDraggable, children }: TreeRowProps) => {
  const drag = useDraggable({ id: tree.id, disabled: !isDraggable });
  return (
    <li className="list-item" ref={drag.setNodeRef} style={drag.isDragging ? { opacity: 0.5 } : undefined}>
      <div className="card-header">
        {isDraggable ? (
          <button
            className="icon"
            type="button"
            aria-label={`Drag ${tree.name}`}
            style={{ cursor: "grab", touchAction: "none" }}
            {...drag.listeners}
            {...drag.attributes}
          >
            <Icon name="drag" />
          </button>
        ) : null}
        <a className="link flex-child-grow" href={editorPath(tree)}>
          {tree.name}
        </a>
        {tree.kind === "story" ? (
          <span className="card-description">{tree.wordCount.toLocaleString("en-US")} words</span>
        ) : null}
        {children}
      </div>
    </li>
  );
};

/** Where a dragged row may be dropped, beside the list. */
export const DropZone = ({ children }: { readonly children: ReactNode }) => {
  const drop = useDroppable({ id: ZONE_ID });
  return (
    <div ref={drop.setNodeRef} className={drop.isOver ? "container drop-over" : "container"}>
      <div className="list-item">{children}</div>
    </div>
  );
};

interface ListScreenProps {
  /** The plural the list goes by: Templates, Stories, or Archive. */
  readonly title: string;
  readonly list: TreeList;
  readonly tools?: ReactNode;
  readonly side: ReactNode;
  /** Called with a row dropped on the zone; without it, no drag. */
  readonly onDrop?: (tree: TreeSummary) => void;
  readonly actionsFor: (tree: TreeSummary) => ReactNode;
}

/** A searchable list of Trees with a sidebar beside it. */
export const ListScreen = ({ title, list, tools, side, onDrop, actionsFor }: ListScreenProps) => {
  const [search, setSearch] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }));
  const trees = list.trees ?? [];
  const wanted = search.trim().toLowerCase();
  const shown = trees.filter((tree) => tree.name.toLowerCase().includes(wanted));
  const emptyText = trees.length === 0 ? "Nothing here yet." : "Nothing matches.";
  const dropped = (draggedId: string, isOverZone: boolean) => {
    const tree = trees.find((other) => other.id === draggedId);
    if (isOverZone && tree !== undefined) onDrop?.(tree);
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragEnd={(event) => dropped(String(event.active.id), event.over?.id === ZONE_ID)}
    >
      <aside className="sidebar container">{side}</aside>
      <main className="page container">
        <h1 className="page-title">{title}</h1>
        <div className="display-flex-column gap-small">
          {tools}
          <input
            className="input"
            type="search"
            aria-label={`Search ${title}`}
            placeholder={`Search ${title}`}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
          {list.problem === undefined ? null : <p role="alert">{list.problem}</p>}
        </div>
        {list.trees !== undefined && shown.length === 0 ? <p className="card-description">{emptyText}</p> : null}
        <ul className="list" aria-label={title}>
          {shown.map((tree) => (
            <TreeRow key={tree.id} tree={tree} isDraggable={onDrop !== undefined}>
              {actionsFor(tree)}
            </TreeRow>
          ))}
        </ul>
      </main>
    </DndContext>
  );
};
