import { useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";

import type { Node, Tree } from "../../core/trees/index";

import { ProblemLine } from "./ProblemLine";
import type { ApplyEdit, NodeActions, Problem } from "./use-tree-editor";
import type { StoryWriting } from "./use-writing-credit";

const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") event.currentTarget.blur();
};

// The browser's input type; a change it did not describe has none.
const inputTypeOf = (event: ChangeEvent): string | undefined =>
  event.nativeEvent instanceof InputEvent ? event.nativeEvent.inputType : undefined;

interface NodeFieldProps {
  readonly node: Node;
  readonly edit: ApplyEdit;
}

interface NameFieldProps extends NodeFieldProps {
  /** A Story's typing; absent in a Template and the Sample. */
  readonly writing: StoryWriting | undefined;
}

/** A Node's name; saved when the Writer leaves the field. */
export const NameField = ({ node, edit, writing }: NameFieldProps) => {
  const [draft, setDraft] = useState(node.name);
  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const after = event.currentTarget.value;
    writing?.track({ field: `name ${node.id}`, before: draft, after, inputType: inputTypeOf(event) });
    setDraft(after);
  };
  const commit = () => {
    const isChanged = draft.trim() !== node.name;
    const wasApplied = isChanged && edit({ type: "rename", nodeId: node.id, name: draft });
    setDraft(wasApplied ? draft.trim() : node.name);
    writing?.leave();
  };
  return (
    <input
      className="input-stretch"
      aria-label={`Name of ${node.name}`}
      placeholder="Name"
      value={draft}
      onChange={change}
      onBlur={commit}
      onKeyDown={blurOnEnter}
    />
  );
};

interface TextFieldProps {
  readonly node: Node;
  readonly actions: NodeActions;
  /** Lines shown; a card's leaf shows 6 and its branch 3. */
  readonly rows?: number;
}

/** A Node's text; every keystroke goes to the editor's Tree. */
export const TextField = ({ node, actions, rows }: TextFieldProps) => {
  const [problem, setProblem] = useState<Problem>();
  const change = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const field = event.currentTarget;
    const typedLength = field.value.length;
    const refused = actions.writeText(node.id, field.value);
    setProblem(refused);
    if (refused === undefined) {
      actions.writing?.track({ field: `text ${node.id}`, before: node.text, after: field.value, inputType: inputTypeOf(event) });
      return;
    }
    // The refused words vanish; the caret returns to where they went.
    const caret = field.selectionStart - (typedLength - node.text.length);
    window.requestAnimationFrame(() => field.setSelectionRange(caret, caret));
  };
  const isLeaf = actions.tallies?.get(node.id)?.isLeaf === true;
  return (
    <>
      <textarea
        className="input"
        aria-label={`Text of ${node.name}`}
        placeholder={isLeaf ? "Write here" : "Notes"}
        rows={rows ?? (isLeaf ? 6 : 3)}
        value={node.text}
        onChange={change}
        onBlur={() => {
          actions.saveText();
          actions.writing?.leave();
        }}
      />
      <ProblemLine problem={problem} />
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
