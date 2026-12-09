import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { SetStateAction } from "react";

import { describeProblem, getPublishedPart } from "../api-client/index";
import type { PublishedPart, SharedStory } from "../../core/trees/index";

import { Contents } from "./Contents";
import { PartText } from "./PartText";
import { keepingView, reachedIn, readingLine, saveBookmark, savedBookmark, scrollToBookmark, shownRange } from "./bookmark";
import type { Bookmark } from "./bookmark";
import { ShareLinkMarksRow } from "./Marks";
import { ReadLayout } from "./ReadLayout";
import { ReadTitle } from "./ReadTitle";
import { useReadingBeats } from "./reading-beats";
import type { Marks } from "./use-share-link-marks";
import "./StoryReader.css";

const KEPT_PARTS = 3;
// Pixels of text left unread before the next Part loads.
const LOAD_AHEAD = 600;

type Shown = Readonly<{ first: number; parts: readonly PublishedPart[] }>;
type Range = Readonly<{ first: number; last: number }>;

const NOTHING_SHOWN: Shown = { first: 0, parts: [] };
const LOAD_PROBLEM = "Couldn't load the rest of this Story. Try again.";

interface StoryReaderProps {
  readonly token: string;
  readonly story: SharedStory;
  readonly marks: Marks;
}

/** A published Story that unrolls Part by Part as it is read. */
export const StoryReader = ({ token, story, marks }: StoryReaderProps) => {
  const text = useRef<HTMLDivElement>(null);
  // The furthest words read on this visit.
  const wordsReached = useRef(0);
  useReadingBeats(token, marks.marks, wordsReached);
  const isLoading = useRef(false);
  const afterChange = useRef<() => void>(undefined);
  const [start, setStart] = useState<Bookmark>(() => savedBookmark(token, story.parts.length));
  const [shown, setShown] = useState<Shown>(NOTHING_SHOWN);
  const [percent, setPercent] = useState(0);
  const [partInView, setPartInView] = useState(start.part);
  const [isContentsOpen, setContentsOpen] = useState(false);
  const [problem, setProblem] = useState<string>();
  const totalWords = story.parts.reduce((sum, part) => sum + part.wordCount, 0);
  const wordsBefore = (part: number) => story.parts.slice(0, part).reduce((sum, earlier) => sum + earlier.wordCount, 0);

  const load = (part: number, show: (loaded: PublishedPart) => void) => {
    if (isLoading.current) return;
    isLoading.current = true;
    getPublishedPart(token, part).then(
      (loaded) => {
        isLoading.current = false;
        show(loaded);
      },
      (error: unknown) => {
        isLoading.current = false;
        setProblem(describeProblem(error, LOAD_PROBLEM));
      },
    );
  };

  // Change the shown Parts, then run `after` once they are laid out.
  const showThen = (change: SetStateAction<Shown>, after: () => void) => {
    afterChange.current = after;
    setShown(change);
  };

  // Apply a Part's arrival only if the shown Parts are unchanged.
  const isStill = (element: HTMLElement, range: Range) => {
    const now = shownRange(element);
    return now?.first === range.first && now.last === range.last;
  };

  const unrollDown = (element: HTMLElement, range: Range) =>
    load(range.last + 1, (part) => {
      if (!isStill(element, range)) return;
      showThen((current) => {
        const parts = [...current.parts, part].slice(-KEPT_PARTS);
        return { first: range.last + 2 - parts.length, parts };
      }, keepingView(element));
    });

  const unrollUp = (element: HTMLElement, range: Range) =>
    load(range.first - 1, (part) => {
      if (!isStill(element, range)) return;
      const earlier = (current: Shown) => ({ first: range.first - 1, parts: [part, ...current.parts].slice(0, KEPT_PARTS) });
      showThen(earlier, keepingView(element));
    });

  // Add a Part wherever the shown text is about to run out.
  const unroll = (element: HTMLElement) => {
    const range = shownRange(element);
    if (range === undefined) return;
    const box = element.getBoundingClientRect();
    const runsOutBelow = box.bottom - window.innerHeight < LOAD_AHEAD;
    const runsOutAbove = readingLine() - box.top < LOAD_AHEAD;
    const hasPartAfter = range.last + 1 < story.parts.length;
    const hasPartBefore = range.first > 0;
    if (runsOutBelow && hasPartAfter) unrollDown(element, range);
    else if (runsOutAbove && hasPartBefore) unrollUp(element, range);
  };

  // After a scroll, fetch what is needed and note the bookmark.
  const followScroll = useEffectEvent(() => {
    const element = text.current;
    if (element === null) return;
    unroll(element);
    const reached = reachedIn(element);
    if (reached === undefined) return;
    saveBookmark(token, reached.bookmark);
    wordsReached.current = Math.max(wordsReached.current, reached.wordsRead);
    setPartInView(reached.bookmark.part);
    setPercent(totalWords === 0 ? 0 : Math.min(100, Math.round((100 * reached.wordsRead) / totalWords)));
  });

  // Open at the start bookmark: its Part alone, scrolled into view.
  useEffect(() => {
    let isCurrent = true;
    isLoading.current = false;
    load(start.part, (part) => {
      if (!isCurrent) return;
      showThen({ first: start.part, parts: [part] }, () => {
        if (text.current !== null) scrollToBookmark(text.current, start);
      });
    });
    return () => {
      isCurrent = false;
    };
  }, [token, start]);

  useLayoutEffect(() => {
    const change = afterChange.current;
    afterChange.current = undefined;
    change?.();
    followScroll();
  }, [shown]);

  // The bookmark places the page, not the browser's remembered scroll.
  useEffect(() => {
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = "auto";
    };
  }, []);

  useEffect(() => {
    const onScroll = () => requestAnimationFrame(() => followScroll());
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const jumpTo = (part: number) => {
    const bookmark = { part, paragraph: 0 };
    saveBookmark(token, bookmark);
    setContentsOpen(false);
    setStart(bookmark);
  };

  const links = (
    <>
      <button
        className="button-plain"
        type="button"
        aria-expanded={isContentsOpen}
        aria-controls="read-contents"
        onClick={() => setContentsOpen(!isContentsOpen)}
      >
        Contents
      </button>
      <span className="read-percent" aria-label="Read so far">
        {percent}%
      </span>
      {isContentsOpen ? <Contents parts={story.parts} partInView={partInView} onChoose={jumpTo} /> : null}
    </>
  );
  return (
    <ReadLayout links={links}>
      <main className="container read-story">
        <header>
          <ReadTitle>{story.name}</ReadTitle>
          <p className="page-meta">by {story.penName}</p>
          <ShareLinkMarksRow token={token} marks={marks} work="story" />
        </header>
        <div className="read-meter" aria-hidden="true">
          <div style={{ width: `${percent}%` }} />
        </div>
        <div className="read-prose" ref={text}>
          {shown.parts.map((part, index) => {
            const partNumber = shown.first + index;
            return (
              <PartText
                key={partNumber}
                partNumber={partNumber}
                part={part}
                wordsBefore={wordsBefore(partNumber)}
                isLast={partNumber === story.parts.length - 1}
              />
            );
          })}
        </div>
        {problem === undefined ? null : <p role="alert">{problem}</p>}
      </main>
    </ReadLayout>
  );
};
