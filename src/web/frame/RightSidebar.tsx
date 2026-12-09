// The right sidebar: a card to create from, and Templates to copy.

import { useDraggable } from "@dnd-kit/core";

import type { CreatedType, TemplateNode } from "../../core/trees/index";

import { CREATE_ID, useCarriedClass, useCarry } from "./Carry";
import { Clamp } from "./Clamp";
import { DragHandle } from "./DragHandle";
import { ShownLines } from "./ShownText";
import "./RightSidebar.css";

const shelfId = (templateNode: TemplateNode): string => `template:${templateNode.templateId}:${templateNode.nodeId}`;

/** The Template Node a drag carries; undefined for any other drag. */
export function shelvedOf(draggedId: string): Pick<TemplateNode, "templateId" | "nodeId"> | undefined {
  const [source, templateId = "", nodeId = ""] = draggedId.split(":");
  return source === "template" ? { templateId, nodeId } : undefined;
}

interface CreateCardProps {
  readonly type: CreatedType;
}

const CreateCard = ({ type }: CreateCardProps) => {
  const drag = useDraggable({ id: CREATE_ID });
  const { typedName, typeName } = useCarry();
  const carried = useCarriedClass(CREATE_ID);
  const label = `New ${type}`;
  return (
    <div className={`card container${carried}`} ref={drag.setNodeRef}>
      <div className="card-header">
        <DragHandle label={`Drag ${label}`} cardId={CREATE_ID} drag={drag} />
        <input
          className="input-stretch"
          aria-label={`${label} name`}
          placeholder={label}
          value={typedName}
          onChange={(event) => typeName(event.currentTarget.value)}
        />
      </div>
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
  return (
    <aside className="sidebar-wide">
      <CreateCard {...create} />
      <ul className="list" aria-label="Shelf">
        {shelf.map((templateNode) => (
          <ShelfCard key={templateNode.nodeId} templateNode={templateNode} />
        ))}
      </ul>
    </aside>
  );
};
