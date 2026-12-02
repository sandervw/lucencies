import { useEffect, useMemo, useState } from "react";

import { listTemplateBranches } from "../api-client/index";
import { addedTypeOf, createdNameOf, placeOf, talliesOf, type Place, type Tree } from "../../core/trees/index";
import {
  CREATE_ID,
  CarryArea,
  ConfirmModal,
  EMPTY_DRAFT,
  NotFound,
  RightSidebar,
  WriterPage,
  shelvedOf,
  useCarrying,
  type Shelved,
} from "../frame/index";

import { ChildList } from "./ChildCard";
import { EditorSidebar } from "./EditorSidebar";
import { useFocusedId } from "./focus";
import { FocusedNode } from "./FocusedNode";
import { RefusalLine } from "./RefusalLine";
import { archiveMoveFor, useFocusChanges } from "./use-focus-changes";
import { useTreeEditor, type NodeActions, type Refused, type TreeEditor } from "./use-tree-editor";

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

interface Carried {
  readonly carriedId: string;
  readonly tree: Tree;
  readonly shelf: readonly Shelved[];
  /** The name the create card gives its Node. */
  readonly createdName: string;
}

// The carried card's name; undefined while nothing is carried.
function carriedNameOf({ carriedId, tree, shelf, createdName }: Carried): string | undefined {
  const shelvedId = shelvedOf(carriedId)?.nodeId;
  const shelvedName = shelf.find((shelved) => shelved.nodeId === shelvedId)?.name;
  return carriedId === CREATE_ID ? createdName : (placeOf(tree, carriedId)?.node.name ?? shelvedName);
}

interface ProblemProps {
  readonly refused: Refused | undefined;
  /** What went wrong with a change; shown instead of the refusal. */
  readonly problem: string | undefined;
}

// What went wrong, on its own card above the Node in focus.
const Problem = ({ refused, problem }: ProblemProps) => {
  if (refused === undefined && problem === undefined) return null;
  return <div className="card container">{problem === undefined ? <RefusalLine refused={refused} /> : <p role="alert">{problem}</p>}</div>;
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
  const createdType = addedTypeOf(tree.kind);
  const shelf = useShelf(isStory);
  const tallies = useMemo(() => (isStory ? talliesOf(tree) : undefined), [isStory, tree]);
  // An address naming no Node shows the Root.
  const focus = placeOf(tree, useFocusedId()) ?? { node: tree.root, parent: undefined, level: 1 };
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const changes = useFocusChanges({ tree, focus, editor, draft });
  const carrying = useCarrying(changes.drop);
  const carriedId = carrying.carriedId ?? "";
  const isNodeCarried = placeOf(tree, carriedId) !== undefined;
  const archiveMove = archiveMoveFor(tree, carrying.carriedId);
  const createdName = createdNameOf(draft.name, createdType);

  const actions: NodeActions = { tree, edit: editor.edit, writeText: editor.writeText, saveText: editor.saveText, tallies };

  return (
    <CarryArea
      carrying={carrying}
      carriedName={carriedNameOf({ carriedId, tree, shelf, createdName })}
      isBinnable={isNodeCarried}
      archiveMove={archiveMove}
    >
      <EditorSidebar tree={tree} archiveMove={archiveMove} isBinShown={isNodeCarried} />
      <main className="page" data-saving={editor.isSaving}>
        <Problem refused={ready.problem} problem={changes.problem} />
        <FocusedNode key={`${focus.node.id} ${ready.loadCount}`} place={focus} actions={actions}>
          <ChildList place={focus} actions={actions} />
        </FocusedNode>
      </main>
      <RightSidebar type={createdType} draft={draft} onChange={setDraft} shelf={shelf} />
      {changes.isAskingDelete ? (
        <ConfirmModal
          question={deleteQuestion(tree, focus)}
          confirmLabel="Delete"
          onConfirm={changes.deleteFocus}
          onCancel={changes.cancelDelete}
        />
      ) : null}
    </CarryArea>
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
  if (state.status === "failed") {
    return (
      <main className="page-form container">
        <p role="alert">Couldn&apos;t load this page. Reload it.</p>
      </main>
    );
  }
  return <main className="page" />;
};

/** The tree editor for one Template or Story. */
export const TreeEditorPage = ({ treeId }: { readonly treeId: string }) => (
  <WriterPage>
    <LoadedEditor treeId={treeId} />
  </WriterPage>
);
