import { useDraggable, useDroppable } from "@dnd-kit/core";

import {
  fileNameOf,
  storyFileTextOnly,
  storyFileWithHeadings,
  templateFileOf,
  type Tree,
  type TreeSummary,
} from "../../core/trees/index";

import { Icon } from "../frame/index";

import { BIN_ID, shelfId } from "./moves";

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

// One Template on the shelf; a drop copies it under a Node.
const ShelfItem = ({ template }: { readonly template: TreeSummary }) => {
  const drag = useDraggable({ id: shelfId(template.id) });
  return (
    <li
      className="list-item"
      ref={drag.setNodeRef}
      aria-label={`Drag Template ${template.name}`}
      style={{ cursor: "grab", touchAction: "none" }}
      {...drag.listeners}
      {...drag.attributes}
    >
      {template.name}
    </li>
  );
};

// The bin shows only while a Node is dragged.
const Bin = ({ isShown }: { readonly isShown: boolean }) => {
  const drop = useDroppable({ id: BIN_ID });
  return (
    <div ref={drop.setNodeRef} className={isShown ? "trash-zone container" : "display-none"} aria-label="Bin">
      <Icon name="bin" />
    </div>
  );
};

interface EditorSidebarProps {
  readonly tree: Tree;
  readonly templates: readonly TreeSummary[];
  readonly isBinShown: boolean;
}

/** Beside the Tree: the way back, export, the Template shelf, the bin. */
export const EditorSidebar = ({ tree, templates, isBinShown }: EditorSidebarProps) => {
  const isStory = tree.kind === "story";
  return (
    <aside className="sidebar container">
      <div className="display-flex-column gap-small">
        <a className="link list-item" href={isStory ? "/stories" : "/templates"}>
          {isStory ? "Stories" : "Templates"}
        </a>
        <ExportButtons tree={tree} />
      </div>
      {templates.length === 0 ? null : (
        <>
          <p className="card-description list-item">Drag a Template onto a node</p>
          <ul className="list" aria-label="Templates">
            {templates.map((template) => (
              <ShelfItem key={template.id} template={template} />
            ))}
          </ul>
        </>
      )}
      <Bin isShown={isBinShown} />
    </aside>
  );
};
