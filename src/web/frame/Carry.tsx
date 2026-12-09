// Carrying a card: by a drag, or a tap on its grip.

import { DndContext, DragOverlay, MeasuringStrategy, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

import { createdNameOf, type ArchiveMove, type CreatedType } from "../../core/trees/index";

import { Icon } from "./icons";
import "./Carry.css";

/** The drop target that deletes what lands on it. */
export const BIN_ID = "bin";

/** The drop target that archives or restores a Story. */
export const ARCHIVE_ID = "archive";

/** The archive area's name for each move. */
export const ARCHIVE_LABELS: Readonly<Record<ArchiveMove, string>> = { archive: "Archive", restore: "Restore" };

/** The problem line for a Story's failed archive or restore. */
export const ARCHIVE_FAILURE = "Couldn't move the Story. Try again.";

// The bin measures zero until a card is carried.
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

/** The drag ID of the create card. */
export const CREATE_ID = "create";

/** Lands a carried card on a target, with the create card's name. */
export type Land = (cardId: string, targetId: string, createdName: string) => void;

/** What the Writer carries, and how to pick up and put down. */
export interface Carrying {
  /** The card a drag or a tap holds. */
  readonly carriedId: string | undefined;
  readonly isDragging: boolean;
  /** The name typed into the create card; landing it empties it. */
  readonly typedName: string;
  readonly typeName: (name: string) => void;
  /** What the create card makes here. */
  readonly createdType: CreatedType;
  /** The name the create card gives: the typed one, or its default. */
  readonly createdName: string;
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
export const useCarrying = (land: Land, createdType: CreatedType): Carrying => {
  const [carried, setCarried] = useState<Carried>();
  const [typedName, typeName] = useState("");
  const createdName = createdNameOf(typedName, createdType);
  const putBack = () => setCarried(undefined);
  // Every drop lands here; a landed create card starts empty again.
  const landOn = (cardId: string | undefined, targetId: string | undefined) => {
    putBack();
    if (cardId === undefined || targetId === undefined) return;
    land(cardId, targetId, createdName);
    if (cardId === CREATE_ID) typeName("");
  };
  return {
    carriedId: carried?.cardId,
    isDragging: carried?.by === "drag",
    typedName,
    typeName,
    createdType,
    createdName,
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
  /** The name of a carried card the screen holds; undefined otherwise. */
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
  const name = carrying.carriedId === CREATE_ID ? carrying.createdName : carriedName;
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
          {carrying.isDragging && name !== undefined ? <div className="card container">{name}</div> : null}
        </DragOverlay>
        {name === undefined ? null : <Tray name={name} isBinnable={isBinnable} archiveMove={archiveMove} />}
      </DndContext>
    </CarryContext>
  );
};
