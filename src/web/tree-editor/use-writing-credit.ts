// A Story's Writing time and Typed words, its beats, and its badges.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  NOT_TYPING,
  TYPING_GAP_MILLISECONDS,
  pausedTyping,
  takeBeat,
  typed,
  typedSourceOf,
  type NamedBadge,
  type WritingBeat,
} from "../../core/achievements/index";
import { getStoryBadges, type WritingCredited } from "../api-client/index";
import { useNotices } from "../frame/index";

/** One change to a Node's text or name. */
export type FieldChange = Readonly<{
  /** Names the Node and the kind of field. */
  field: string;
  before: string;
  after: string;
  /** The browser's input type; undefined when it gave none. */
  inputType: string | undefined;
}>;

/** What a Story's fields need: track keys, leave, and the badges. */
export type StoryWriting = Readonly<{
  track: (change: FieldChange) => void;
  /** The Writer left the field or the Node. */
  leave: () => void;
  badges: readonly NamedBadge[];
}>;

/** The beats a save carries, and what to do with its answer. */
export type WritingCredit = StoryWriting &
  Readonly<{
    /** The beat for a save after a pause or a blur. */
    beatAfterPause: () => WritingBeat | undefined;
    /** The beat for a save while keys still come. */
    beatWhileTyping: () => WritingBeat | undefined;
    credit: (answer: WritingCredited | undefined) => void;
    reloadBadges: () => void;
  }>;

/** Count a Story's typing in the browser; hold notices meanwhile. */
export const useWritingCredit = (treeId: string): WritingCredit => {
  const { refresh, hold, release } = useNotices();
  const [badges, setBadges] = useState<readonly NamedBadge[]>([]);
  const typing = useRef(NOT_TYPING);
  const gapTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(gapTimer.current), []);

  const track = useCallback(
    (change: FieldChange) => {
      const { inputType, ...fieldChange } = change;
      const keystroke = { ...fieldChange, source: typedSourceOf(inputType), at: performance.now() };
      typing.current = typed(typing.current, keystroke);
      hold();
      window.clearTimeout(gapTimer.current);
      gapTimer.current = window.setTimeout(release, TYPING_GAP_MILLISECONDS);
    },
    [hold, release],
  );

  const leave = useCallback(() => {
    window.clearTimeout(gapTimer.current);
    release();
  }, [release]);

  // Nothing typed since the last beat sends no beat.
  const beatWhileTyping = useCallback((): WritingBeat | undefined => {
    const taken = takeBeat(typing.current);
    typing.current = taken.typing;
    if (taken.activeMilliseconds === 0 && taken.typedWords === 0) return undefined;
    const { activeMilliseconds, typedWords } = taken;
    return { activeMilliseconds, typedWords, offsetMinutes: new Date().getTimezoneOffset() };
  }, []);

  // After a pause, the word just finished counts too.
  const beatAfterPause = useCallback((): WritingBeat | undefined => {
    typing.current = pausedTyping(typing.current);
    return beatWhileTyping();
  }, [beatWhileTyping]);

  const credit = useCallback(
    (answer: WritingCredited | undefined) => {
      if (answer === undefined) return;
      setBadges(answer.badges);
      if (answer.earned > 0) refresh();
    },
    [refresh],
  );

  const reloadBadges = useCallback(() => {
    getStoryBadges(treeId).then(setBadges, (error: unknown) => console.error("Couldn't load the Story's badges", error));
  }, [treeId]);

  return useMemo(
    () => ({ track, leave, badges, beatAfterPause, beatWhileTyping, credit, reloadBadges }),
    [track, leave, badges, beatAfterPause, beatWhileTyping, credit, reloadBadges],
  );
};
