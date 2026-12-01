import type { useDraggable } from "@dnd-kit/core";

import { useCarry } from "./Carry";
import { Icon } from "./icons";

interface DragHandleProps {
  readonly label: string;
  /** The drag ID of the card the grip moves. */
  readonly cardId: string;
  readonly drag: ReturnType<typeof useDraggable>;
}

/** The grip that drags a card; a tap picks it up. */
export const DragHandle = ({ label, cardId, drag }: DragHandleProps) => {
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
