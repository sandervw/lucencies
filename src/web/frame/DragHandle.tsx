import { useDraggable } from "@dnd-kit/core";
import type { ReactNode } from "react";

import { useCarry } from "./Carry";
import { Icon } from "./icons";

interface DragHandleProps {
  readonly label: string;
  /** The drag ID of the card the grip moves. */
  readonly cardId: string;
  readonly drag: ReturnType<typeof useDraggable>;
}

// The grip that drags a card; a tap picks it up.
const DragHandle = ({ label, cardId, drag }: DragHandleProps) => {
  const carrying = useCarry();
  return (
    <button
      className="icon"
      type="button"
      aria-label={label}
      style={{ cursor: "grab", touchAction: "none" }}
      {...drag.listeners}
      {...drag.attributes}
      aria-pressed={carrying.carriedId === cardId}
      onClick={() => carrying.toggle(cardId)}
    >
      <Icon name="drag" />
    </button>
  );
};

/** A carried card's drag node, its card class, and its grip. */
export type CarriedCard = Readonly<{
  setNodeRef: (element: HTMLElement | null) => void;
  /** The card's classes; a carried card is dimmed. */
  className: string;
  grip: ReactNode;
}>;

/** One card a drag or a tap carries; `name` labels its grip. */
export const useCarriedCard = (cardId: string, name: string): CarriedCard => {
  const drag = useDraggable({ id: cardId });
  const carried = useCarry().carriedId === cardId ? " carried" : "";
  return {
    setNodeRef: drag.setNodeRef,
    className: `card container${carried}`,
    grip: <DragHandle label={`Drag ${name}`} cardId={cardId} drag={drag} />,
  };
};
