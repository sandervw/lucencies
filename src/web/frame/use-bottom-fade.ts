// A scrolling column fades at its bottom while content hides below.

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/** What a scrolling box takes to fade while content hides below. */
export interface BottomFade<Box extends HTMLElement> {
  readonly box: RefObject<Box | null>;
  readonly isFading: boolean;
  readonly onScroll: () => void;
}

const hidesBelow = (element: HTMLElement): boolean =>
  element.scrollTop + element.clientHeight < element.scrollHeight - 2;

/** Fade a scrolling box while content hides below its bottom edge. */
export function useBottomFade<Box extends HTMLElement>(): BottomFade<Box> {
  const box = useRef<Box>(null);
  const [isFading, setIsFading] = useState(false);
  const onScroll = () => {
    if (box.current !== null) setIsFading(hidesBelow(box.current));
  };
  useEffect(() => {
    const element = box.current;
    if (element === null) return undefined;
    const measure = () => setIsFading(hidesBelow(element));
    // The box or its content resizes, or content arrives and leaves.
    const sizes = new ResizeObserver(measure);
    const watchAll = () => [element, ...element.children].forEach((item) => sizes.observe(item));
    const arrivals = new MutationObserver(() => {
      watchAll();
      measure();
    });
    arrivals.observe(element, { childList: true });
    watchAll();
    measure();
    return () => {
      sizes.disconnect();
      arrivals.disconnect();
    };
  }, []);
  return { box, isFading, onScroll };
}
