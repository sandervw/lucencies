import { useDroppable } from "@dnd-kit/core";

import { ARCHIVE_ID, ARCHIVE_LABELS, BIN_ID, useCarry } from "./Carry";
import { Icon } from "./icons";
import "./Bin.css";

/** The bin; it shows only while something deletable is carried. */
export const Bin = () => {
  const drop = useDroppable({ id: BIN_ID });
  const carrying = useCarry();
  return (
    <button
      ref={drop.setNodeRef}
      className={carrying.isBinnable ? "trash-zone icon-danger container" : "display-none"}
      type="button"
      aria-label="Bin"
      onClick={() => carrying.place(BIN_ID)}
    >
      <Icon name="bin" />
    </button>
  );
};

/** The archive area; it shows only while a Story is carried. */
export const ArchiveArea = () => {
  const drop = useDroppable({ id: ARCHIVE_ID });
  const carrying = useCarry();
  const move = carrying.archiveMove;
  return (
    <button
      ref={drop.setNodeRef}
      className={move === undefined ? "display-none" : "archive-zone container"}
      type="button"
      aria-label={ARCHIVE_LABELS[move ?? "archive"]}
      onClick={() => carrying.place(ARCHIVE_ID)}
    >
      <Icon name={move ?? "archive"} />
    </button>
  );
};
