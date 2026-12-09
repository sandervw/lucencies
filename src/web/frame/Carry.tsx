// Carrying a card: by a drag, or a tap on its grip.

import { DndContext, DragOverlay, MeasuringStrategy, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

import type { ArchiveMove } from "../../core/trees/index";

import { Icon } from "./icons";
import "./Carry.css";

/** The drop target that deletes what lands on it. */
export const BIN_ID = "bin";

/** The drop target that archives or restores a Story. */
export const ARCHIVE_ID = "archive";

/** The archive area's name for each move. */
export const ARCHIVE_LABELS: Readonly<Record<ArchiveMove, string>> = { archive: "Archive", restore: "Restore" };

// The bin measures zero until a card is carried.
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

/** The drag ID of the create card. */
export const CREATE_ID = "create";

/** Lands a carried card on a target, with the typed name. */
export type Land = (cardId: string, targetId: string, typedName: string) => void;

/** What the Writer carries, and how to pick up and put down. */
export interface Carrying {
  /** The card a drag or a tap holds. */
  readonly carriedId: string | undefined;
  readonly isDragging: boolean;
  /** The name typed into the create card; landing it empties it. */
  readonly typedName: string;
  readonly typeName: (name: string) => void;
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
  const [typedName, typeName] = useState("");
  const putBack = () => setCarried(undefined);
  // Every drop lands here; a landed create card starts empty again.
  const landOn = (cardId: string | undefined, targetId: string | undefined) => {
    putBack();
    if (cardId === undefined || targetId === undefined) return;
    land(cardId, targetId, typedName);
    if (cardId === CREATE_ID) typeName("");
  };
  return {
    carriedId: carried?.cardId,
    isDragging: carried?.by === "drag",
    typedName,
    typeName,
    toggle: (cardId) => setCarried(carried?.cardId === cardId ? undefined : { cardId, by: "tap" }),
    place: (targetId) => landOn(carried?.cardId, targetId),
    putBack,
    startDrag: (cardId) => setCarried({ cardId, by: "drag" }),
    endDrag: landOn,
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
        <button className="icon icon-danger" type="button" aria-label={`Delete ${name}`} onClick={() => carrying.place(BIN_ID)}>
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
      <button className="button-plain" type="button" onClick={carrying.putBack}>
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
