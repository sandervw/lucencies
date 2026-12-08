// The right sidebar: a card to create from, and Templates to copy.

import { useDraggable } from "@dnd-kit/core";

import type { CreatedType, TemplateNode } from "../../core/trees/index";

import { useCarriedClass } from "./Carry";
import { Clamp } from "./Clamp";
import { DragHandle } from "./DragHandle";
import { ShownLines } from "./ShownText";
import { useBottomFade } from "./use-bottom-fade";

/** The drag ID of the create card. */
export const CREATE_ID = "create";

/** The name and text typed into the create card. */
export type Draft = Readonly<{ name: string; text: string }>;

/** A create card nobody has typed into. */
export const EMPTY_DRAFT: Draft = { name: "", text: "" };

const shelfId = (templateNode: TemplateNode): string => `template:${templateNode.templateId}:${templateNode.nodeId}`;

/** The Template Node a drag carries; undefined for any other drag. */
export function shelvedOf(draggedId: string): Pick<TemplateNode, "templateId" | "nodeId"> | undefined {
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
    <div className={`card container${carried}`} ref={drag.setNodeRef}>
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

const ShelfCard = ({ templateNode }: { readonly templateNode: TemplateNode }) => {
  const cardId = shelfId(templateNode);
  const drag = useDraggable({ id: cardId });
  const carried = useCarriedClass(cardId);
  const { templateId, nodeId, name } = templateNode;
  const address = `/templates/${templateId}#${nodeId}`;
  return (
    <li aria-label={`Template ${name}`} ref={drag.setNodeRef}>
      <div className={`card container${carried}`}>
        <div className="card-header">
          <DragHandle label={`Drag Template ${name}`} cardId={cardId} drag={drag} />
          <a className="link" href={address}>
            {name}
          </a>
        </div>
        {/* Read here; a click on the whole text opens it to edit */}
        <Clamp rows={2} onWholeClick={() => window.location.assign(address)}>
          <div className="text-box on-card" aria-label={`Text of Template ${name}`}>
            <ShownLines text={templateNode.text} />
          </div>
        </Clamp>
      </div>
    </li>
  );
};

interface RightSidebarProps extends CreateCardProps {
  /** The Template Nodes a Story may copy; empty elsewhere. */
  readonly shelf: readonly TemplateNode[];
}

/** The create card, then the Templates to drag into a Story. */
export const RightSidebar = ({ shelf, ...create }: RightSidebarProps) => {
  const fade = useBottomFade<HTMLUListElement>();
  return (
    <aside className={`sidebar-wide${fade.isFading ? " fading" : ""}`}>
      <CreateCard {...create} />
      <ul className="list" aria-label="Shelf" ref={fade.box} onScroll={fade.onScroll}>
        {shelf.map((templateNode) => (
          <ShelfCard key={templateNode.nodeId} templateNode={templateNode} />
        ))}
      </ul>
    </aside>
  );
};
