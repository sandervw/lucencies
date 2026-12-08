// The Shelf shows three cards; the fourth fades out, hinting at more.

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";

const SHOWN = 3;
// How much of the fourth card shows, fading out.
const PEEK = 0.6;

/** What the Shelf takes to show three cards and fade. */
export interface ShelfFade {
  readonly list: RefObject<HTMLUListElement | null>;
  /** The cut and the fade's length, set on the sidebar. */
  readonly style: CSSProperties | undefined;
  readonly isFading: boolean;
  readonly onScroll: () => void;
}

const isAtEndOf = (element: HTMLElement): boolean => element.scrollTop + element.clientHeight >= element.scrollHeight - 2;

/** Cut the Shelf after three cards; fade until scrolled to its end. */
export function useShelfFade(): ShelfFade {
  const list = useRef<HTMLUListElement>(null);
  const [style, setStyle] = useState<CSSProperties>();
  const [isAtEnd, setIsAtEnd] = useState(true);
  const onScroll = () => {
    if (list.current !== null) setIsAtEnd(isAtEndOf(list.current));
  };
  useEffect(() => {
    const element = list.current;
    if (element === null) return undefined;
    const measure = () => {
      const cards = [...element.children].filter((item) => item instanceof HTMLElement);
      const [first, peeking] = [cards[0], cards[SHOWN]];
      setIsAtEnd(isAtEndOf(element));
      // Three cards or fewer all show.
      if (first === undefined || peeking === undefined) {
        setStyle(undefined);
        return;
      }
      const peek = peeking.offsetHeight * PEEK;
      const height = peeking.offsetTop - first.offsetTop + peek;
      setStyle({ "--shelf-height": `${height}px`, "--fade": `${peek}px` } as CSSProperties);
    };
    // Cards arrive, leave, and open; each changes the cut.
    const sizes = new ResizeObserver(measure);
    const watchCards = () => [...element.children].forEach((item) => sizes.observe(item));
    const arrivals = new MutationObserver(() => {
      watchCards();
      measure();
    });
    arrivals.observe(element, { childList: true });
    watchCards();
    measure();
    return () => {
      sizes.disconnect();
      arrivals.disconnect();
    };
  }, []);
  return { list, style, isFading: style !== undefined && !isAtEnd, onScroll };
}
