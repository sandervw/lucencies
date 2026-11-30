import { fileNameOf, storyFileTextOnly, storyFileWithHeadings, templateFileOf, type Tree } from "../../core/trees/index";

import { Bin } from "../frame/index";

import { listPathOf } from "./FocusedNode";

// Hand the browser a text file to save.
function download(fileName: string, text: string): void {
  const address = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = address;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(address);
}

// Export needs no server: core turns the loaded Tree into a file.
const ExportButtons = ({ tree }: { readonly tree: Tree }) => {
  const fileName = fileNameOf(tree);
  if (tree.kind === "template") {
    return (
      <button className="btn" type="button" onClick={() => download(fileName, templateFileOf(tree))}>
        Export
      </button>
    );
  }
  return (
    <>
      <button className="btn" type="button" onClick={() => download(fileName, storyFileWithHeadings(tree))}>
        Export with headings
      </button>
      <button className="btn" type="button" onClick={() => download(fileName, storyFileTextOnly(tree))}>
        Export text only
      </button>
    </>
  );
};

interface EditorSidebarProps {
  readonly tree: Tree;
  readonly isBinShown: boolean;
}

/** Left of the Tree: the way back, export, and the bin. */
export const EditorSidebar = ({ tree, isBinShown }: EditorSidebarProps) => (
  <aside className="sidebar container">
    <div className="display-flex-column gap-small">
      <a className="link list-item" href={listPathOf(tree)}>
        {tree.kind === "story" ? "Stories" : "Templates"}
      </a>
      <ExportButtons tree={tree} />
    </div>
    <Bin isShown={isBinShown} />
  </aside>
);
