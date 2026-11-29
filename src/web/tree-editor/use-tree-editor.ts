// The editor's copy of one Tree: applies each Edit, then sends it.

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, describeProblem, getTree, sendEdit, sendTemplateAdd } from "../api-client/index";
import {
  applyEdit,
  type Applied,
  type Edit,
  type Node,
  type Refusal,
  type Tally,
  type TemplateAdd,
  type Tree,
  type TreeSummary,
} from "../../core/trees/index";

const SAVE_PAUSE_MILLISECONDS = 800;
const SAVE_FAILURE = "Couldn't save. Your last change was undone.";
const RELOADING = "Still loading. Try again in a moment.";

/** What the editor shows: loading, missing, failed, or a Tree to edit. */
export type EditorState =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "missing" }>
  | Readonly<{ status: "failed" }>
  | Readonly<{ status: "ready"; tree: Tree; loadCount: number; problem: string | undefined }>;

type Ready = Extract<EditorState, { status: "ready" }>;

/** Apply an Edit to the copy; true when core allowed it. */
export type ApplyEdit = (edit: Edit) => boolean;

/** Put typed text in the copy; returns the reason if refused. */
export type WriteText = (nodeId: string, text: string) => string | undefined;

/** Add from Template; the API copies, then the Tree reloads. */
export type AddFromTemplate = (add: TemplateAdd) => void;

/** What a Node's controls need from the editor. */
export interface NodeActions {
  readonly tree: Tree;
  readonly edit: ApplyEdit;
  readonly writeText: WriteText;
  /** Send typed text now, without waiting for a pause. */
  readonly saveText: () => void;
  readonly askDelete: (node: Node) => void;
  /** A Story's Tallies by Node ID; a Template has none. */
  readonly tallies: ReadonlyMap<string, Tally> | undefined;
  /** The Templates a Story may add from. */
  readonly templates: readonly TreeSummary[];
  readonly addFromTemplate: AddFromTemplate;
}

/** The editor's state and the ways to change its Tree. */
export type TreeEditor = Readonly<{
  state: EditorState;
  isSaving: boolean;
  edit: ApplyEdit;
  writeText: WriteText;
  saveText: () => void;
  addFromTemplate: AddFromTemplate;
}>;

// Text typed into one Node and not yet sent.
type HeldText = Readonly<{ nodeId: string; text: string; timer: number }>;

const whenReady = (change: (ready: Ready) => EditorState) => (state: EditorState) =>
  state.status === "ready" ? change(state) : state;

/** Load a Tree; apply each Edit, then send it. */
export const useTreeEditor = (treeId: string): TreeEditor => {
  const [state, setState] = useState<EditorState>({ status: "loading" });
  const [unsavedCount, setUnsavedCount] = useState(0);
  // The newest copy; Edits in one tick build on it.
  const newestTree = useRef<Tree>(undefined);
  const sending = useRef(Promise.resolve());
  const heldText = useRef<HeldText>(undefined);
  const loadCount = useRef(0);

  const load = useCallback(
    async (problem: string | undefined) => {
      try {
        const tree = await getTree(treeId);
        newestTree.current = tree;
        loadCount.current += 1;
        setState({ status: "ready", tree, loadCount: loadCount.current, problem });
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

  // Requests go one at a time; a failed one reloads the Tree.
  const queue = useCallback(
    (request: () => Promise<void>, failure: string) => {
      setUnsavedCount((count) => count + 1);
      sending.current = sending.current
        .then(request)
        .catch((error: unknown) => load(describeProblem(error, failure)))
        .finally(() => setUnsavedCount((count) => count - 1));
    },
    [load],
  );

  const saveText = useCallback(() => {
    const held = heldText.current;
    if (held === undefined) return;
    window.clearTimeout(held.timer);
    heldText.current = undefined;
    queue(() => sendEdit(treeId, { type: "setText", nodeId: held.nodeId, text: held.text }), SAVE_FAILURE);
    // The queued request now counts in place of the held text.
    setUnsavedCount((count) => count - 1);
  }, [treeId, queue]);

  // Nothing applies while the Tree reloads.
  const applyToCopy = useCallback((change: Edit): Applied | Refusal => {
    if (newestTree.current === undefined) return { ok: false, reason: RELOADING };
    const applied = applyEdit(newestTree.current, change);
    if (applied.ok) {
      newestTree.current = applied.tree;
      setState(whenReady((ready) => ({ ...ready, tree: applied.tree, problem: undefined })));
    }
    return applied;
  }, []);

  const edit = useCallback<ApplyEdit>(
    (change) => {
      // Typed text goes first, so the API sees Edits in order.
      saveText();
      const applied = applyToCopy(change);
      if (!applied.ok) {
        setState(whenReady((ready) => ({ ...ready, problem: applied.reason })));
        return false;
      }
      queue(() => sendEdit(treeId, change), SAVE_FAILURE);
      return true;
    },
    [treeId, queue, saveText, applyToCopy],
  );

  const writeText = useCallback<WriteText>(
    (nodeId, text) => {
      if (heldText.current?.nodeId !== nodeId) saveText();
      const applied = applyToCopy({ type: "setText", nodeId, text });
      if (!applied.ok) return applied.reason;
      // Each keystroke restarts the pause; one request sends the text.
      if (heldText.current === undefined) setUnsavedCount((count) => count + 1);
      else window.clearTimeout(heldText.current.timer);
      heldText.current = { nodeId, text, timer: window.setTimeout(saveText, SAVE_PAUSE_MILLISECONDS) };
      return undefined;
    },
    [saveText, applyToCopy],
  );

  const addFromTemplate = useCallback<AddFromTemplate>(
    (add) => {
      saveText();
      // No Edit applies until the copied Nodes are loaded.
      newestTree.current = undefined;
      const copyThenLoad = async () => {
        await sendTemplateAdd(treeId, add);
        await load(undefined);
      };
      queue(copyThenLoad, "Couldn't add the Template. Try again.");
    },
    [treeId, load, queue, saveText],
  );

  return { state, isSaving: unsavedCount > 0, edit, writeText, saveText, addFromTemplate };
};
