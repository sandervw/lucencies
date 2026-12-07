import { useEffect, useMemo, useState } from "react";

import { listTemplateBranches } from "../api-client/index";
import {
  TREE_KIND_NAMES,
  addedTypeOf,
  createdNameOf,
  isRoot,
  placeOf,
  talliesOf,
  type Place,
  type TemplateNode,
  type Tree,
} from "../../core/trees/index";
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
} from "../frame/index";

import { ChildList } from "./ChildCard";
import { EditorSidebar } from "./EditorSidebar";
import { useFocusedId } from "./focus";
import { FocusedNode } from "./FocusedNode";
import { ProblemLine } from "./ProblemLine";
import { archiveMoveFor, useFocusChanges } from "./use-focus-changes";
import { useTreeEditor, type NodeActions, type Problem, type TreeEditor } from "./use-tree-editor";

// A Story's shelf: every Node under the Roots of the Writer's Templates.
const useShelf = (isStory: boolean): readonly TemplateNode[] => {
  const [shelf, setShelf] = useState<readonly TemplateNode[]>([]);
  useEffect(() => {
    if (!isStory) return;
    // Without the shelf the Story still edits; the console says why.
    listTemplateBranches().then(
      setShelf,
      (error: unknown) => console.error("Couldn't load the Template shelf", error),
    );
  }, [isStory]);
  return shelf;
};

interface Carried {
  readonly carriedId: string;
  readonly tree: Tree;
  readonly shelf: readonly TemplateNode[];
  /** The name the create card gives its Node. */
  readonly createdName: string;
}

// The carried card's name; undefined while nothing is carried.
function carriedNameOf({ carriedId, tree, shelf, createdName }: Carried): string | undefined {
  const shelvedId = shelvedOf(carriedId)?.nodeId;
  const shelvedName = shelf.find((templateNode) => templateNode.nodeId === shelvedId)?.name;
  return carriedId === CREATE_ID ? createdName : (placeOf(tree, carriedId)?.node.name ?? shelvedName);
}

interface ProblemCardProps {
  readonly editorProblem: Problem | undefined;
  /** What went wrong with a drop; shown instead of the editor's Problem. */
  readonly dropProblem: string | undefined;
}

// What went wrong, on its own card above the Node in focus.
const ProblemCard = ({ editorProblem, dropProblem }: ProblemCardProps) => {
  if (editorProblem === undefined && dropProblem === undefined) return null;
  return (
    <div className="card container">
      {dropProblem === undefined ? <ProblemLine problem={editorProblem} /> : <p role="alert">{dropProblem}</p>}
    </div>
  );
};

const deleteQuestion = (tree: Tree, focus: Place): string =>
  isRoot(focus)
    ? `Delete the ${TREE_KIND_NAMES[tree.kind].one} "${focus.node.name}"? This cannot be undone.`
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
  const { writing } = editor;
  const { leave, reloadBadges } = writing;

  // A Story's badges load once; saves and publishing replace them.
  useEffect(() => {
    if (isStory) reloadBadges();
  }, [isStory, reloadBadges]);

  // Leaving the Node in focus lets waiting notices show.
  useEffect(() => leave(), [focus.node.id, leave]);

  const actions: NodeActions = {
    tree,
    edit: editor.edit,
    writeText: editor.writeText,
    saveText: editor.saveText,
    tallies,
    writing: isStory ? writing : undefined,
  };

  return (
    <CarryArea
      carrying={carrying}
      carriedName={carriedNameOf({ carriedId, tree, shelf, createdName })}
      isBinnable={isNodeCarried}
      archiveMove={archiveMove}
    >
      <EditorSidebar
        tree={tree}
        archiveMove={archiveMove}
        isBinShown={isNodeCarried}
        isSaving={editor.isSaving}
        onShareChanged={isStory ? reloadBadges : () => undefined}
      />
      <main className="page" data-saving={editor.isSaving}>
        <ProblemCard editorProblem={ready.problem} dropProblem={changes.problem} />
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
