// Carrying a card: by a drag, or a tap on its grip.

import { DndContext, DragOverlay, MeasuringStrategy, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

import { Icon } from "./icons";

/** The drop target that deletes what lands on it. */
export const BIN_ID = "bin";

/** The drop target that archives or restores a Story. */
export const ARCHIVE_ID = "archive";

/** What the archive area does with a carried Story. */
export type ArchiveMove = "archive" | "restore";

/** The archive area's name for each move. */
export const ARCHIVE_LABELS: Readonly<Record<ArchiveMove, string>> = { archive: "Archive", restore: "Restore" };

// The bin measures zero until a card is carried.
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

/** Lands a carried card on a drop target. */
export type Land = (cardId: string, targetId: string) => void;

/** What the Writer carries, and how to pick up and put down. */
export interface Carrying {
  /** The card a drag or a tap holds. */
  readonly carriedId: string | undefined;
  readonly isDragging: boolean;
  /** A tap on a grip: hold its card, or put it back. */
  readonly toggle: (cardId: string) => void;
  /** A tap on a drop target: land the held card there. */
  readonly place: (targetId: string) => void;
  readonly putBack: () => void;
  readonly startDrag: (cardId: string) => void;
  readonly endDrag: (cardId: string, targetId: string | undefined) => void;
}

// The one card carried, and whether a drag or tap holds it.
type Carried = Readonly<{ cardId: string; by: "drag" | "tap" }>;

/** The carrying state of one screen; `land` makes each drop's change. */
export const useCarrying = (land: Land): Carrying => {
  const [carried, setCarried] = useState<Carried>();
  const putBack = () => setCarried(undefined);
  return {
    carriedId: carried?.cardId,
    isDragging: carried?.by === "drag",
    toggle: (cardId) => setCarried(carried?.cardId === cardId ? undefined : { cardId, by: "tap" }),
    place: (targetId) => {
      putBack();
      if (carried !== undefined) land(carried.cardId, targetId);
    },
    putBack,
    startDrag: (cardId) => setCarried({ cardId, by: "drag" }),
    endDrag: (cardId, targetId) => {
      putBack();
      if (targetId !== undefined) land(cardId, targetId);
    },
  };
};

const CarryContext = createContext<Carrying | undefined>(undefined);

/** The carrying state of the area a card is in. */
export const useCarry = (): Carrying => {
  const carrying = useContext(CarryContext);
  if (carrying === undefined) throw new Error("useCarry needs a CarryArea above it");
  return carrying;
};

/** The class that dims a card while it is carried. */
export const useCarriedClass = (cardId: string): string => (useCarry().carriedId === cardId ? " carried" : "");

interface TrayProps {
  readonly name: string;
  readonly isBinnable: boolean;
  readonly archiveMove: ArchiveMove | undefined;
}

// A phone shows what is held, its areas, and Put back.
const Tray = ({ name, isBinnable, archiveMove }: TrayProps) => {
  const carrying = useCarry();
  return (
    <div className="tray container" aria-label="Holding">
      {isBinnable ? (
        <button className="icon-danger" type="button" aria-label={`Delete ${name}`} onClick={() => carrying.place(BIN_ID)}>
          <Icon name="bin" />
        </button>
      ) : null}
      {archiveMove === undefined ? null : (
        <button
          className="icon"
          type="button"
          aria-label={`${ARCHIVE_LABELS[archiveMove]} ${name}`}
          onClick={() => carrying.place(ARCHIVE_ID)}
        >
          <Icon name={archiveMove} />
        </button>
      )}
      <p className="flex-child-grow card-description">
        Holding <strong className="link">{name}</strong>
      </p>
      <button className="btn-plain" type="button" onClick={carrying.putBack}>
        Put back
      </button>
    </div>
  );
};

interface CarryAreaProps {
  readonly carrying: Carrying;
  /** The carried card's name; undefined while nothing is carried. */
  readonly carriedName: string | undefined;
  /** Whether the bin takes the carried card. */
  readonly isBinnable: boolean;
  /** What the archive area does with the carried card, if anything. */
  readonly archiveMove?: ArchiveMove | undefined;
  readonly children: ReactNode;
}

/** A screen whose cards are carried by a drag or a tap. */
export const CarryArea = ({ carrying, carriedName, isBinnable, archiveMove, children }: CarryAreaProps) => {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }));
  return (
    <CarryContext value={carrying}>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        measuring={MEASURING}
        onDragStart={(event) => carrying.startDrag(String(event.active.id))}
        onDragEnd={(event) => carrying.endDrag(String(event.active.id), event.over === null ? undefined : String(event.over.id))}
        onDragCancel={carrying.putBack}
      >
        {children}
        {/* The overlay flies back after a drop; it must not catch clicks. */}
        <DragOverlay style={{ pointerEvents: "none" }}>
          {carrying.isDragging && carriedName !== undefined ? <div className="card container">{carriedName}</div> : null}
        </DragOverlay>
        {carriedName === undefined ? null : <Tray name={carriedName} isBinnable={isBinnable} archiveMove={archiveMove} />}
      </DndContext>
    </CarryContext>
  );
};
