import type { useDraggable } from "@dnd-kit/core";

import { Icon } from "./icons";

interface DragHandleProps {
  readonly label: string;
  readonly drag: ReturnType<typeof useDraggable>;
}

/** The grip a card is dragged by. */
export const DragHandle = ({ label, drag }: DragHandleProps) => (
  <button
    className="icon"
    type="button"
    aria-label={label}
    style={{ cursor: "grab", touchAction: "none" }}
    {...drag.listeners}
    {...drag.attributes}
  >
    <Icon name="drag" />
  </button>
);
