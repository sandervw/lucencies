// The right sidebar: a card to create from, and Templates to copy.

import { useDraggable } from "@dnd-kit/core";
import { useState } from "react";

import { describeProblem, sendEdit } from "../api-client/index";
import type { CreatedType } from "../../core/trees/index";

import { useCarriedClass } from "./Carry";
import { DragHandle } from "./DragHandle";
import { SavedText } from "./SavedText";

/** The drag ID of the create card. */
export const CREATE_ID = "create";

/** The name and text typed into the create card. */
export type Draft = Readonly<{ name: string; text: string }>;

/** A create card nobody has typed into. */
export const EMPTY_DRAFT: Draft = { name: "", text: "" };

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
  const carried = useCarriedClass(CREATE_ID);
  const label = `New ${type}`;
  return (
    <div className={`card container display-flex-column gap-small${carried}`} ref={drag.setNodeRef}>
      <div className="card-header">
        <DragHandle label={`Drag ${label}`} cardId={CREATE_ID} drag={drag} />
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
  const cardId = shelfId(shelved);
  const drag = useDraggable({ id: cardId });
  const carried = useCarriedClass(cardId);
  const { templateId, nodeId, name } = shelved;
  const [problem, setProblem] = useState<string>();
  const save = (text: string) => {
    sendEdit(templateId, { type: "setText", nodeId, text }).then(
      () => setProblem(undefined),
      (error: unknown) => setProblem(describeProblem(error, "Couldn't save the text. Try again.")),
    );
  };
  return (
    <li aria-label={`Template ${name}`} ref={drag.setNodeRef}>
      <div className={`card container display-flex-column gap-small${carried}`}>
        <div className="card-header">
          <DragHandle label={`Drag Template ${name}`} cardId={cardId} drag={drag} />
          <a className="link" href={`/templates/${templateId}#${nodeId}`}>
            {name}
          </a>
        </div>
        <SavedText label={`Text of Template ${name}`} text={shelved.text} onSave={save} />
        {problem === undefined ? null : <p role="alert">{problem}</p>}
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
  <aside className="sidebar min-width-25">
    <CreateCard {...create} />
    <ul className="list" aria-label="Shelf">
      {shelf.map((shelved) => (
        <ShelfCard key={shelved.nodeId} shelved={shelved} />
      ))}
    </ul>
  </aside>
);
