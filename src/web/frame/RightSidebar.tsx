// The right sidebar: a card to create from, and Templates to copy.

import { createdNameOf, type TemplateNode } from "../../core/trees/index";
import { focusAddress } from "../../core/site/index";
import { editorPath } from "../api-client/index";

import { CREATE_ID, useCarry } from "./Carry";
import { Clamp } from "./Clamp";
import { useCarriedCard } from "./DragHandle";
import { ShownLines } from "./ShownText";
import "./RightSidebar.css";

const shelfId = (templateNode: TemplateNode): string => `template:${templateNode.templateId}:${templateNode.nodeId}`;

/** The Template Node a drag carries; undefined for any other drag. */
export function shelvedOf(draggedId: string): Pick<TemplateNode, "templateId" | "nodeId"> | undefined {
  const [source, templateId = "", nodeId = ""] = draggedId.split(":");
  return source === "template" ? { templateId, nodeId } : undefined;
}

const CreateCard = () => {
  const { typedName, typeName, createdType } = useCarry();
  // The name the card gives when nothing is typed.
  const label = createdNameOf("", createdType);
  const card = useCarriedCard(CREATE_ID, label);
  return (
    <div className={card.className} ref={card.setNodeRef}>
      <div className="card-header">
        {card.grip}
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
  const { templateId, nodeId, name } = templateNode;
  const card = useCarriedCard(shelfId(templateNode), `Template ${name}`);
  const address = `${editorPath({ id: templateId, kind: "template" })}${focusAddress(nodeId)}`;
  return (
    <li aria-label={`Template ${name}`} ref={card.setNodeRef}>
      <div className={card.className}>
        <div className="card-header">
          {card.grip}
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

interface RightSidebarProps {
  /** The Template Nodes a Story may copy; empty elsewhere. */
  readonly shelf: readonly TemplateNode[];
}

/** The create card, then the Templates to drag into a Story. */
export const RightSidebar = ({ shelf }: RightSidebarProps) => {
  return (
    <aside className="sidebar-wide">
      <CreateCard />
      <ul className="list" aria-label="Shelf">
        {shelf.map((templateNode) => (
          <ShelfCard key={templateNode.nodeId} templateNode={templateNode} />
        ))}
      </ul>
    </aside>
  );
};
