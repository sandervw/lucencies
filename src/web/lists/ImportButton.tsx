// The button that imports a Story file or Template file.

import { useRef } from "react";
import type { ChangeEvent } from "react";

import { createTree, describeProblem } from "../api-client/index";
import { TREE_KIND_NAMES, readStoryFile, readTemplateFile, type TreeKind } from "../../core/trees/index";
import { useNotices } from "../frame/index";

import type { TreeList } from "./use-tree-list";

interface ToolProps {
  readonly kind: TreeKind;
  readonly list: TreeList;
}

/** Pick a Story file or Template file and import it. */
export const ImportButton = ({ kind, list }: ToolProps) => {
  const picker = useRef<HTMLInputElement>(null);
  const { refresh } = useNotices();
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
      refresh();
      list.showProblem(undefined);
      list.reload();
    } catch (error) {
      list.showProblem(describeProblem(error, "Couldn't import the file. Try again."));
    }
  };
  return (
    <>
      <button className="button" type="button" onClick={() => picker.current?.click()}>
        Import
      </button>
      <input
        ref={picker}
        className="display-none"
        type="file"
        aria-label={`${TREE_KIND_NAMES[kind].one} file to import`}
        accept={kind === "story" ? ".md,.markdown,.txt" : ".json"}
        onChange={(event) => void importFile(event)}
      />
    </>
  );
};
