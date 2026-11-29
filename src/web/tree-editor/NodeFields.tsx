import { useEffect, useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";

import { NO_ROOM_REFUSAL, countWords, mayHoldWords, type Node, type Tree } from "../../core/trees/index";

import type { ApplyEdit, NodeActions } from "./use-tree-editor";

const SAVE_PAUSE_MILLISECONDS = 800;

const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") event.currentTarget.blur();
};

interface NodeFieldProps {
  readonly node: Node;
  readonly edit: ApplyEdit;
}

/** A Node's name; saved when the Writer leaves the field. */
export const NameField = ({ node, edit }: NodeFieldProps) => {
  const [draft, setDraft] = useState(node.name);
  const commit = () => {
    const isChanged = draft.trim() !== node.name;
    const wasApplied = isChanged && edit({ type: "rename", nodeId: node.id, name: draft });
    setDraft(wasApplied ? draft.trim() : node.name);
  };
  return (
    <input
      className="input-stretch"
      aria-label={`Name of ${node.name}`}
      placeholder="Name"
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={blurOnEnter}
    />
  );
};

interface TextFieldProps {
  readonly node: Node;
  readonly actions: NodeActions;
}

/** A Node's text; a Full Leaf refuses every added word. */
export const TextField = ({ node, actions }: TextFieldProps) => {
  const { edit, holdDraft, tree } = actions;
  const [draft, setDraft] = useState(node.text);
  const [isRefused, setRefused] = useState(false);
  // Saved after a pause in typing, and when the Writer leaves.
  useEffect(() => {
    if (draft === node.text) return undefined;
    holdDraft(1);
    const save = () => edit({ type: "setText", nodeId: node.id, text: draft });
    const timer = window.setTimeout(save, SAVE_PAUSE_MILLISECONDS);
    return () => {
      window.clearTimeout(timer);
      holdDraft(-1);
    };
  }, [draft, node.id, node.text, edit, holdDraft]);
  const commit = () => {
    if (draft !== node.text) edit({ type: "setText", nodeId: node.id, text: draft });
  };
  const change = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const field = event.currentTarget;
    const isAllowed = mayHoldWords(tree, node.id, countWords(draft), countWords(field.value));
    setRefused(!isAllowed);
    if (isAllowed) {
      setDraft(field.value);
      return;
    }
    // The refused words vanish; the caret returns to where they went.
    const caret = field.selectionStart - (field.value.length - draft.length);
    window.requestAnimationFrame(() => field.setSelectionRange(caret, caret));
  };
  const isLeaf = actions.tallies?.get(node.id)?.isLeaf === true;
  return (
    <>
      <textarea
        className="input"
        aria-label={`Text of ${node.name}`}
        placeholder={isLeaf ? "Write here" : "Notes"}
        rows={isLeaf ? 6 : 3}
        value={draft}
        onChange={change}
        onBlur={commit}
      />
      {isRefused ? <p role="alert">{NO_ROOM_REFUSAL}</p> : null}
    </>
  );
};

/** A Node's Word weight, 1 to 100; saved on leaving the field. */
export const WordWeightField = ({ node, edit }: NodeFieldProps) => {
  const [draft, setDraft] = useState(String(node.wordWeight));
  const commit = () => {
    const wordWeight = Number(draft);
    const isChanged = wordWeight !== node.wordWeight;
    const wasApplied = isChanged && edit({ type: "setWordWeight", nodeId: node.id, wordWeight });
    setDraft(String(wasApplied ? wordWeight : node.wordWeight));
  };
  return (
    <input
      className="input-center"
      aria-label={`Word weight of ${node.name}`}
      placeholder="Word weight"
      inputMode="numeric"
      size={3}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={blurOnEnter}
    />
  );
};

const limitText = (wordLimit: number | null): string => (wordLimit === null ? "" : String(wordLimit));

/** A Story's Word limit; empty means no limit. */
export const WordLimitField = ({ tree, edit }: { readonly tree: Tree; readonly edit: ApplyEdit }) => {
  const [draft, setDraft] = useState(limitText(tree.wordLimit));
  const commit = () => {
    const typed = draft.replaceAll(",", "").trim();
    const wordLimit = typed === "" ? null : Number(typed);
    const isChanged = wordLimit !== tree.wordLimit;
    const wasApplied = isChanged && edit({ type: "setWordLimit", wordLimit });
    setDraft(limitText(wasApplied ? wordLimit : tree.wordLimit));
  };
  return (
    <input
      className="input-center"
      aria-label="Word limit"
      placeholder="No limit"
      inputMode="numeric"
      size={8}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={blurOnEnter}
    />
  );
};
