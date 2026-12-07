// Reading time: a Writer on another's Story reports words reached.

import { useEffect } from "react";
import type { RefObject } from "react";

import { isOtherWriter, type ShareLinkMarks } from "../../core/achievements/index";
import { sendReadingBeat } from "../api-client/index";

const READING_BEAT_MILLISECONDS = 10_000;

/** While in view, send the furthest words read every ten seconds. */
export const useReadingBeats = (token: string, marks: ShareLinkMarks | undefined, wordsReached: RefObject<number>): void => {
  const isReadingWriter = marks !== undefined && isOtherWriter(marks.reader);
  useEffect(() => {
    // A Visitor and the Owner earn no Reading time.
    if (!isReadingWriter) return undefined;
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      sendReadingBeat(token, wordsReached.current).catch((error: unknown) =>
        console.error("Couldn't send the reading beat", error),
      );
    };
    beat();
    const timer = window.setInterval(beat, READING_BEAT_MILLISECONDS);
    return () => window.clearInterval(timer);
  }, [token, isReadingWriter, wordsReached]);
};
