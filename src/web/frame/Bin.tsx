import { useDroppable } from "@dnd-kit/core";

import { BIN_ID, useCarry } from "./Carry";
import { Icon } from "./icons";

/** The bin; it shows only while something deletable is carried. */
export const Bin = ({ isShown }: { readonly isShown: boolean }) => {
  const drop = useDroppable({ id: BIN_ID });
  const carrying = useCarry();
  return (
    <button
      ref={drop.setNodeRef}
      className={isShown ? "trash-zone container" : "display-none"}
      type="button"
      aria-label="Bin"
      onClick={() => carrying.place(BIN_ID)}
    >
      <Icon name="bin" />
    </button>
  );
};
