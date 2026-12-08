import {
  fileNameOf,
  storyFileTextOnly,
  storyFileWithHeadings,
  templateFileOf,
  type ArchiveMove,
  type Tree,
} from "../../core/trees/index";

import { ArchiveArea, Bin, LeftSidebar } from "../frame/index";

import { ShareButton } from "./ShareButton";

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
      <button className="button" type="button" onClick={() => download(fileName, templateFileOf(tree))}>
        Export
      </button>
    );
  }
  return (
    <>
      <button className="button" type="button" onClick={() => download(fileName, storyFileWithHeadings(tree))}>
        Export with headings
      </button>
      <button className="button" type="button" onClick={() => download(fileName, storyFileTextOnly(tree))}>
        Export text only
      </button>
    </>
  );
};

interface EditorSidebarProps {
  readonly tree: Tree;
  /** What the archive area does with the carried card, if anything. */
  readonly archiveMove: ArchiveMove | undefined;
  readonly isBinShown: boolean;
  /** True while an Edit is on its way to the server. */
  readonly isSaving: boolean;
  /** Called after a publish, republish, or other Share link change. */
  readonly onShareChanged: () => void;
}

/** Left of the Tree: sections, export, sharing, archive area, and bin. */
export const EditorSidebar = ({ tree, archiveMove, isBinShown, isSaving, onShareChanged }: EditorSidebarProps) => (
  <LeftSidebar>
    <ExportButtons tree={tree} />
    <ShareButton tree={tree} isSaving={isSaving} onShareChanged={onShareChanged} />
    <ArchiveArea move={archiveMove} />
    <Bin isShown={isBinShown} />
  </LeftSidebar>
);
