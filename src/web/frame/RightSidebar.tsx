// The right sidebar: a card to create from, and Templates to copy.

import { useDraggable } from "@dnd-kit/core";

import { sendEdit } from "../api-client/index";

import { DragHandle } from "./DragHandle";
import { SavedText } from "./SavedText";

/** The drag ID of the create card. */
export const CREATE_ID = "create";

/** What a create card makes: a root, a leaf, or a branch. */
export type CreatedType = "root" | "leaf" | "branch";

/** The name and text typed into the create card. */
export type Draft = Readonly<{ name: string; text: string }>;

/** A create card nobody has typed into. */
export const EMPTY_DRAFT: Draft = { name: "", text: "" };

/** The name a dropped create card gives; unnamed is "New root". */
export const nameOfDraft = (draft: Draft, type: CreatedType): string =>
  draft.name.trim() === "" ? `New ${type}` : draft.name;

/** One Template Node on the shelf. */
export type Shelved = Readonly<{ templateId: string; nodeId: string; name: string; text: string }>;

const shelfId = (shelved: Shelved): string => `template:${shelved.templateId}:${shelved.nodeId}`;

/** The Template Node a drag carries; undefined for any other drag. */
export function shelvedOf(draggedId: string): Readonly<{ templateId: string; nodeId: string }> | undefined {
  const [source, templateId = "", nodeId = ""] = draggedId.split(":");
  return source === "template" ? { templateId, nodeId } : undefined;
}

interface CreateCardProps {
  readonly type: CreatedType;
  readonly draft: Draft;
  readonly onChange: (draft: Draft) => void;
}

const CreateCard = ({ type, draft, onChange }: CreateCardProps) => {
  const drag = useDraggable({ id: CREATE_ID });
  const label = `New ${type}`;
  return (
    <div className="card container display-flex-column gap-small" ref={drag.setNodeRef} style={drag.isDragging ? { opacity: 0.5 } : undefined}>
      <div className="card-header">
        <DragHandle label={`Drag ${label}`} drag={drag} />
        <input
          className="input-stretch font-medium"
          aria-label={`${label} name`}
          placeholder={label}
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.currentTarget.value })}
        />
      </div>
      <textarea
        className="input"
        aria-label={`${label} text`}
        placeholder="Write something here..."
        rows={3}
        value={draft.text}
        onChange={(event) => onChange({ ...draft, text: event.currentTarget.value })}
      />
    </div>
  );
};

const ShelfCard = ({ shelved }: { readonly shelved: Shelved }) => {
  const drag = useDraggable({ id: shelfId(shelved) });
  const { templateId, nodeId, name } = shelved;
  const save = (text: string) => {
    // A failed save keeps the typed text; the console says why.
    sendEdit(templateId, { type: "setText", nodeId, text }).catch((error: unknown) =>
      console.error(`Couldn't save the text of Template node ${nodeId}`, error),
    );
  };
  return (
    <li aria-label={`Template ${name}`} ref={drag.setNodeRef} style={drag.isDragging ? { opacity: 0.5 } : undefined}>
      <div className="card container display-flex-column gap-small">
        <div className="card-header">
          <DragHandle label={`Drag Template ${name}`} drag={drag} />
          <a className="link" href={`/templates/${templateId}#${nodeId}`}>
            {name}
          </a>
        </div>
        <SavedText label={`Text of Template ${name}`} text={shelved.text} onSave={save} />
      </div>
    </li>
  );
};

interface RightSidebarProps extends CreateCardProps {
  /** The Template Nodes a Story may copy; empty elsewhere. */
  readonly shelf: readonly Shelved[];
}

/** The create card, then the Templates to drag into a Story. */
export const RightSidebar = ({ shelf, ...create }: RightSidebarProps) => (
  <aside className="sidebar container">
    <CreateCard {...create} />
    <ul className="list" aria-label="Shelf">
      {shelf.map((shelved) => (
        <ShelfCard key={shelved.nodeId} shelved={shelved} />
      ))}
    </ul>
  </aside>
);
