import { useState } from "react";

import { useCarry } from "./Carry";
import { Icon } from "./icons";
import "./LandingSpot.css";

interface LandingSpotProps {
  /** The drop target a tap on the spot stands for. */
  readonly dropId: string;
  /** A seam stays a dotted line until the pointer reaches it. */
  readonly shape: "landing" | "seam";
  /** Whether a dragged card is over the spot's drop target. */
  readonly isOver: boolean;
  readonly setDropNode?: (element: HTMLElement | null) => void;
}

/** Where a carried card may land; a tap places the card. */
export const LandingSpot = ({ dropId, shape, isOver, setDropNode }: LandingSpotProps) => {
  const carrying = useCarry();
  const [isPointed, setPointed] = useState(false);
  return (
    <button
      ref={setDropNode}
      className={isOver || isPointed ? `${shape} over` : shape}
      type="button"
      aria-label="Place here"
      onClick={() => carrying.place(dropId)}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
    >
      <Icon name="plus" />
      <span>Place here</span>
    </button>
  );
};
