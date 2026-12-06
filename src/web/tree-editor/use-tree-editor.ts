// The editor's copy of one Tree: applies each Edit, then sends it.

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, describeProblem, getMe, getTree, sendEdit, sendTemplateAdd } from "../api-client/index";
import { allowanceRefusalFor, canUpgradeFrom, fitsAllowance, type Plan } from "../../core/accounts/index";
import { applyEdit, wordCountOf, type Edit, type Tally, type TemplateAdd, type Tree } from "../../core/trees/index";

const SAVE_PAUSE_MILLISECONDS = 800;
const SAVE_FAILURE = "Couldn't save. Your last change was undone.";
const RELOADING = "Still loading. Try again in a moment.";

/** Why a change failed; an allowance Refusal offers Pricing. */
export type Problem = Readonly<{ reason: string; offersPricing: boolean }>;

const problemFor = (reason: string): Problem => ({ reason, offersPricing: false });

const allowanceProblem = (plan: Plan): Problem => ({
  reason: allowanceRefusalFor(plan),
  offersPricing: canUpgradeFrom(plan),
});

// A failed request as a problem line; the API names the allowance.
const problemFrom = (error: unknown, failure: string, plan: Plan | undefined): Problem => {
  const isAllowance = error instanceof ApiError && error.code === "word_allowance";
  return isAllowance && plan !== undefined ? allowanceProblem(plan) : problemFor(describeProblem(error, failure));
};

// The Writer's Plan and Word total, kept current as this Tree changes.
type PlanAndWordTotal = Readonly<{ plan: Plan; wordTotal: number }>;

/** What the editor shows: loading, missing, failed, or a Tree to edit. */
export type EditorState =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "missing" }>
  | Readonly<{ status: "failed" }>
  | Readonly<{ status: "ready"; tree: Tree; loadCount: number; problem: Problem | undefined }>;

type Ready = Extract<EditorState, { status: "ready" }>;

/** Apply an Edit to the copy; true when core allowed it. */
export type ApplyEdit = (edit: Edit) => boolean;

/** Put typed text in the copy; returns why if refused. */
export type WriteText = (nodeId: string, text: string) => Problem | undefined;

/** Add from Template; the API copies, then the Tree reloads. */
export type AddFromTemplate = (add: TemplateAdd) => void;

/** What a Node's controls need from the editor. */
export interface NodeActions {
  readonly tree: Tree;
  readonly edit: ApplyEdit;
  readonly writeText: WriteText;
  /** Send typed text now, without waiting for a pause. */
  readonly saveText: () => void;
  /** A Story's Tallies by Node ID; a Template has none. */
  readonly tallies: ReadonlyMap<string, Tally> | undefined;
}

/** The editor's state and the ways to change its Tree. */
export type TreeEditor = Readonly<{
  state: EditorState;
  isSaving: boolean;
  edit: ApplyEdit;
  writeText: WriteText;
  saveText: () => void;
  addFromTemplate: AddFromTemplate;
  /** Send typed text; resolves once every request has answered. */
  settle: () => Promise<void>;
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
  const planAndWordTotal = useRef<PlanAndWordTotal>(undefined);
  const sending = useRef(Promise.resolve());
  const heldText = useRef<HeldText>(undefined);
  const loadCount = useRef(0);
  const startedLoads = useRef(0);

  const load = useCallback(
    async (problem: Problem | undefined) => {
      startedLoads.current += 1;
      const started = startedLoads.current;
      // An older load must not overwrite a newer one's Tree.
      const isNewest = () => started === startedLoads.current;
      try {
        const [tree, meResponse] = await Promise.all([getTree(treeId), getMe()]);
        if (!isNewest()) return;
        newestTree.current = tree;
        planAndWordTotal.current = { plan: meResponse.plan, wordTotal: meResponse.wordTotal };
        loadCount.current += 1;
        setState({ status: "ready", tree, loadCount: loadCount.current, problem });
      } catch (error) {
        const isMissing = error instanceof ApiError && error.status === 404;
        if (!isMissing) console.error(`Couldn't load tree ${treeId}`, error);
        if (!isNewest()) return;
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
        .catch((error: unknown) => load(problemFrom(error, failure, planAndWordTotal.current?.plan)))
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

  // Returns why the change did not apply, if it did not.
  const applyToCopy = useCallback((change: Edit): Problem | undefined => {
    const before = newestTree.current;
    const stored = planAndWordTotal.current;
    if (before === undefined || stored === undefined) return problemFor(RELOADING);
    const applied = applyEdit(before, change);
    if (!applied.ok) return problemFor(applied.reason);
    const wordTotal = stored.wordTotal + wordCountOf(applied.tree) - wordCountOf(before);
    // The API refuses the same Edits, as a condition of its write.
    if (!fitsAllowance(stored.plan, { before: stored.wordTotal, after: wordTotal })) {
      return allowanceProblem(stored.plan);
    }
    planAndWordTotal.current = { plan: stored.plan, wordTotal };
    newestTree.current = applied.tree;
    setState(whenReady((ready) => ({ ...ready, tree: applied.tree, problem: undefined })));
    return undefined;
  }, []);

  const edit = useCallback<ApplyEdit>(
    (change) => {
      // Typed text goes first, so the API sees Edits in order.
      saveText();
      const problem = applyToCopy(change);
      if (problem !== undefined) {
        setState(whenReady((ready) => ({ ...ready, problem })));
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
      const problem = applyToCopy({ type: "setText", nodeId, text });
      if (problem !== undefined) return problem;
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

  const settle = useCallback(() => {
    saveText();
    return sending.current;
  }, [saveText]);

  return { state, isSaving: unsavedCount > 0, edit, writeText, saveText, addFromTemplate, settle };
};
