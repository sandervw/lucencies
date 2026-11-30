import { useDroppable } from "@dnd-kit/core";

import { Icon } from "./icons";

/** The drop target that deletes what is dropped on it. */
export const BIN_ID = "bin";

/** The bin; it shows only while something deletable is dragged. */
export const Bin = ({ isShown }: { readonly isShown: boolean }) => {
  const drop = useDroppable({ id: BIN_ID });
  return (
    <div ref={drop.setNodeRef} className={isShown ? "trash-zone container" : "display-none"} aria-label="Bin">
      <Icon name="bin" />
    </div>
  );
};
