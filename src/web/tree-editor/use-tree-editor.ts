// The editor's copy of one Tree: applies each Edit, then sends it.

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, describeProblem, getTree, sendEdit, sendTemplateAdd } from "../api-client/index";
import { applyEdit, type Edit, type Node, type Tally, type TemplateAdd, type Tree, type TreeSummary } from "../../core/trees/index";

/** What the editor shows: loading, missing, failed, or a Tree to edit. */
export type EditorState =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "missing" }>
  | Readonly<{ status: "failed" }>
  | Readonly<{ status: "ready"; tree: Tree; loadCount: number; unsavedEdits: number; problem: string | undefined }>;

type Ready = Extract<EditorState, { status: "ready" }>;

/** Apply an Edit to the copy; true when core allowed it. */
export type ApplyEdit = (edit: Edit) => boolean;

/** Add from Template; the API copies, then the Tree reloads. */
export type AddFromTemplate = (add: TemplateAdd) => void;

/** What a Node's controls need from the editor. */
export interface NodeActions {
  readonly tree: Tree;
  readonly edit: ApplyEdit;
  readonly askDelete: (node: Node) => void;
  /** Counts text typed but not yet sent. */
  readonly holdDraft: (change: 1 | -1) => void;
  /** A Story's Tallies by Node ID; a Template has none. */
  readonly tallies: ReadonlyMap<string, Tally> | undefined;
  /** The Templates a Story may add from. */
  readonly templates: readonly TreeSummary[];
  readonly addFromTemplate: AddFromTemplate;
}

const whenReady = (change: (ready: Ready) => EditorState) => (state: EditorState) =>
  state.status === "ready" ? change(state) : state;

/** Load a Tree; apply each Edit, then send it. */
export const useTreeEditor = (
  treeId: string,
): Readonly<{ state: EditorState; edit: ApplyEdit; addFromTemplate: AddFromTemplate }> => {
  const [state, setState] = useState<EditorState>({ status: "loading" });
  // The newest copy; Edits in one tick build on it.
  const newestTree = useRef<Tree>(undefined);
  const sending = useRef(Promise.resolve());
  const loadCount = useRef(0);

  const load = useCallback(
    async (problem: string | undefined) => {
      try {
        const tree = await getTree(treeId);
        newestTree.current = tree;
        loadCount.current += 1;
        setState({ status: "ready", tree, loadCount: loadCount.current, unsavedEdits: 0, problem });
      } catch (error) {
        const isMissing = error instanceof ApiError && error.status === 404;
        if (!isMissing) console.error(`Couldn't load tree ${treeId}`, error);
        setState({ status: isMissing ? "missing" : "failed" });
      }
    },
    [treeId],
  );

  useEffect(() => {
    void load(undefined);
  }, [load]);

  const edit = useCallback<ApplyEdit>(
    (change) => {
      if (newestTree.current === undefined) return false;
      const applied = applyEdit(newestTree.current, change);
      if (!applied.ok) {
        setState(whenReady((ready) => ({ ...ready, problem: applied.reason })));
        return false;
      }
      newestTree.current = applied.tree;
      setState(
        whenReady((ready) => ({ ...ready, tree: applied.tree, unsavedEdits: ready.unsavedEdits + 1, problem: undefined })),
      );
      // A refused or failed save reloads the Tree the API holds.
      sending.current = sending.current
        .then(() => sendEdit(treeId, change))
        .then(
          () => setState(whenReady((ready) => ({ ...ready, unsavedEdits: ready.unsavedEdits - 1 }))),
          (error: unknown) => load(describeProblem(error, "Couldn't save. Your last change was undone.")),
        );
      return true;
    },
    [treeId, load],
  );

  const addFromTemplate = useCallback<AddFromTemplate>(
    (add) => {
      // No Edit applies until the copied Nodes are loaded.
      newestTree.current = undefined;
      setState(whenReady((ready) => ({ ...ready, unsavedEdits: ready.unsavedEdits + 1, problem: undefined })));
      sending.current = sending.current
        .then(() => sendTemplateAdd(treeId, add))
        .then(
          () => load(undefined),
          (error: unknown) => load(describeProblem(error, "Couldn't add the Template. Try again.")),
        );
    },
    [treeId, load],
  );

  return { state, edit, addFromTemplate };
};
