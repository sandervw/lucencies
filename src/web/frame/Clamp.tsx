// Text cut after a few rows; "…" shows the rest.

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, MouseEvent, ReactNode, RefObject } from "react";
import "./Clamp.css";

/** Rows shown before the "…"; "fill" fills the screen. */
export type Rows = number | "fill";

// Whether the text box inside runs past what shows.
function useIsCut(wrap: RefObject<HTMLDivElement | null>): boolean {
  const [isCut, setIsCut] = useState(false);
  useEffect(() => {
    const element = wrap.current;
    if (element === null) return undefined;
    const measure = () => {
      const box = element.querySelector(".text-box");
      setIsCut(box !== null && box.scrollHeight > box.clientHeight + 1);
    };
    // A box resizes, or its text or editor changes.
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);
    const changes = new MutationObserver(measure);
    changes.observe(element, { childList: true, subtree: true, characterData: true });
    measure();
    return () => {
      sizes.disconnect();
      changes.disconnect();
    };
  }, [wrap]);
  return isCut;
}

interface ClampProps {
  readonly rows: Rows;
  /** A click on text shown whole; read-only text uses it. */
  readonly onWholeClick?: () => void;
  readonly children: ReactNode;
}

/** A text box cut at its rows; "…" or typing opens it. */
export const Clamp = ({ rows, onWholeClick, children }: ClampProps) => {
  const wrap = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isCut = useIsCut(wrap) && !isOpen;
  const classes = ["clamp", rows === "fill" ? "fill" : "", isOpen ? "open" : "", isCut ? "cut" : ""];
  const style = rows === "fill" ? undefined : ({ "--rows": rows } as CSSProperties);
  const openOnTyping = (event: FocusEvent<HTMLDivElement>) => {
    if (event.target.classList.contains("text-box")) setIsOpen(true);
  };
  const open = (event: MouseEvent) => {
    event.stopPropagation();
    setIsOpen(true);
  };
  return (
    <div
      className={classes.filter(Boolean).join(" ")}
      style={style}
      ref={wrap}
      onFocus={openOnTyping}
      onClick={isCut ? undefined : onWholeClick}
    >
      {children}
      {isCut ? (
        <button type="button" className="clamp-more" aria-label="Show all the text" onClick={open}>
          …
        </button>
      ) : null}
    </div>
  );
};
