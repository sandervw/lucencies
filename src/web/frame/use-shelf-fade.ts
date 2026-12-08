// The Shelf fills its column; hidden cards below fade it out.

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/** What the Shelf takes to fade while cards hide below. */
export interface ShelfFade {
  readonly list: RefObject<HTMLUListElement | null>;
  readonly isFading: boolean;
  readonly onScroll: () => void;
}

const hidesBelow = (element: HTMLElement): boolean =>
  element.scrollTop + element.clientHeight < element.scrollHeight - 2;

/** Fade the Shelf while cards hide below its bottom edge. */
export function useShelfFade(): ShelfFade {
  const list = useRef<HTMLUListElement>(null);
  const [isFading, setIsFading] = useState(false);
  const onScroll = () => {
    if (list.current !== null) setIsFading(hidesBelow(list.current));
  };
  useEffect(() => {
    const element = list.current;
    if (element === null) return undefined;
    const measure = () => setIsFading(hidesBelow(element));
    // The Shelf or a card resizes, or cards arrive and leave.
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
  return { list, isFading, onScroll };
}
