// The editor's copy of one Tree: applies each Edit, then sends it.

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, describeProblem, getMe, getTree, isGone, sendEdit, sendTemplateAdd } from "../api-client/index";
import { allowanceRefusalFor, canUpgradeFrom, fitsAllowance, type MeResponse, type Plan } from "../../core/accounts/index";
import { LONGEST_HELD_MILLISECONDS, carriesBeat, type NamedBadge, type WritingBeat } from "../../core/achievements/index";
import { applyEdit, wordCountOf, type Edit, type Tally, type TemplateAdd, type Tree } from "../../core/trees/index";
import { useNotices, useWriterTrees } from "../frame/index";

import { useWritingCredit, type StoryWriting, type WritingCredit } from "./use-writing-credit";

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

/** What the editor shows: loading, missing, failed, or a Tree to edit. */
export type EditorState =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "missing" }>
  | Readonly<{ status: "failed" }>
  | Readonly<{ status: "ready"; tree: Tree; writer: PenNameAndPlan; loadCount: number; problem: Problem | undefined }>;

/** The Writer's Pen name and Plan, as the editor loaded them. */
export type PenNameAndPlan = Pick<MeResponse, "penName" | "plan">;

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
  /** A Story's badges; a Template has none. */
  readonly badges: readonly NamedBadge[];
  /** A Story's typing; a Template and the Sample track none. */
  readonly writing?: StoryWriting;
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
  writing: WritingCredit;
}>;

// Text typed into one Node and not yet sent, held since heldSince.
type HeldText = Readonly<{ nodeId: string; text: string; timer: number; heldSince: number }>;

const whenReady = (change: (ready: Ready) => EditorState) => (state: EditorState) =>
  state.status === "ready" ? change(state) : state;

/** Load a Tree; apply each Edit, then send it. */
export const useTreeEditor = (treeId: string): TreeEditor => {
  const [state, setState] = useState<EditorState>({ status: "loading" });
  const [unsavedCount, setUnsavedCount] = useState(0);
  // The newest copy; Edits in one tick build on it.
  const newestTree = useRef<Tree>(undefined);
  // The Writer's Word total, kept current as this Tree changes.
  const wordTotalNow = useRef<number>(undefined);
  const plan = state.status === "ready" ? state.writer.plan : undefined;
  const sending = useRef(Promise.resolve());
  const heldText = useRef<HeldText>(undefined);
  const loadCount = useRef(0);
  const startedLoads = useRef(0);
  const writing = useWritingCredit(treeId);
  const { refresh } = useNotices();
  const { reload: reloadTrees } = useWriterTrees();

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
        wordTotalNow.current = meResponse.wordTotal;
        loadCount.current += 1;
        const writer = { penName: meResponse.penName, plan: meResponse.plan };
        setState({ status: "ready", tree, writer, loadCount: loadCount.current, problem });
      } catch (error) {
        const isMissing = isGone(error);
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
        .catch((error: unknown) => load(problemFrom(error, failure, plan)))
        .finally(() => setUnsavedCount((count) => count - 1));
    },
    [load, plan],
  );

  // Send the held text with the beat beatOf takes.
  const sendHeld = useCallback(
    (beatOf: () => WritingBeat | undefined) => {
      const held = heldText.current;
      if (held === undefined) return;
      window.clearTimeout(held.timer);
      heldText.current = undefined;
      const change: Edit = { type: "setText", nodeId: held.nodeId, text: held.text };
      const beat = beatOf();
      queue(() => sendEdit(treeId, change, beat).then(writing.credit), SAVE_FAILURE);
      // The queued request now counts in place of the held text.
      setUnsavedCount((count) => count - 1);
    },
    [treeId, queue, writing.credit],
  );

  const saveText = useCallback(() => sendHeld(writing.beatAfterPause), [sendHeld, writing.beatAfterPause]);

  // Returns why the change did not apply, if it did not.
  const applyToCopy = useCallback(
    (change: Edit): Problem | undefined => {
      const before = newestTree.current;
      const wordTotalBefore = wordTotalNow.current;
      if (before === undefined || wordTotalBefore === undefined || plan === undefined) return problemFor(RELOADING);
      const applied = applyEdit(before, change);
      if (!applied.ok) return problemFor(applied.reason);
      const wordTotal = wordTotalBefore + wordCountOf(applied.tree) - wordCountOf(before);
      // The API refuses the same Edits, as a condition of its write.
      if (!fitsAllowance(plan, { before: wordTotalBefore, after: wordTotal })) {
        return allowanceProblem(plan);
      }
      wordTotalNow.current = wordTotal;
      newestTree.current = applied.tree;
      setState(whenReady((ready) => ({ ...ready, tree: applied.tree, problem: undefined })));
      return undefined;
    },
    [plan],
  );

  const edit = useCallback<ApplyEdit>(
    (change) => {
      // Typed text goes first, so the API sees Edits in order.
      saveText();
      const problem = applyToCopy(change);
      if (problem !== undefined) {
        setState(whenReady((ready) => ({ ...ready, problem })));
        return false;
      }
      const treeKind = newestTree.current?.kind;
      const isBeatCarried = treeKind !== undefined && carriesBeat({ treeKind, editType: change.type });
      const beat = isBeatCarried ? writing.beatAfterPause() : undefined;
      const send = async () => {
        writing.credit(await sendEdit(treeId, change, beat));
        // A stored rename may be the Root's, the name search finds.
        if (change.type === "rename") reloadTrees();
      };
      queue(send, SAVE_FAILURE);
      return true;
    },
    [treeId, queue, saveText, applyToCopy, writing, reloadTrees],
  );

  const writeText = useCallback<WriteText>(
    (nodeId, text) => {
      if (heldText.current?.nodeId !== nodeId) saveText();
      const problem = applyToCopy({ type: "setText", nodeId, text });
      if (problem !== undefined) return problem;
      // Each keystroke restarts the pause; one request sends the text.
      const held = heldText.current;
      if (held === undefined) setUnsavedCount((count) => count + 1);
      else window.clearTimeout(held.timer);
      const now = performance.now();
      const heldSince = held?.heldSince ?? now;
      heldText.current = { nodeId, text, heldSince, timer: window.setTimeout(saveText, SAVE_PAUSE_MILLISECONDS) };
      if (now - heldSince >= LONGEST_HELD_MILLISECONDS) sendHeld(writing.beatWhileTyping);
      return undefined;
    },
    [saveText, sendHeld, applyToCopy, writing.beatWhileTyping],
  );

  const addFromTemplate = useCallback<AddFromTemplate>(
    (add) => {
      saveText();
      // No Edit applies until the copied Nodes are loaded.
      newestTree.current = undefined;
      const copyThenLoad = async () => {
        await sendTemplateAdd(treeId, add);
        refresh();
        await load(undefined);
      };
      queue(copyThenLoad, "Couldn't add the Template. Try again.");
    },
    [treeId, load, queue, saveText, refresh],
  );

  const settle = useCallback(() => {
    saveText();
    return sending.current;
  }, [saveText]);

  return { state, isSaving: unsavedCount > 0, edit, writeText, saveText, addFromTemplate, settle, writing };
};
