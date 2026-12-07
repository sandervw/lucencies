// Reading time: real time in view, capped by the words reached.

import * as validation from "zod";

// A longer gap between beats was time out of view.
const BEAT_GAP_CAP_MILLISECONDS = 30_000;
// One word's time at the slow pace, 100 words a minute.
const SLOW_WORD_MILLISECONDS = 600;
// One word's time at 400 words a minute, the fastest read.
const FAST_WORD_MILLISECONDS = 150;
const LONG_STORY_WORDS = 1000;

/** What a reader's browser sends while a Story is in view. */
export const readingBeatSchema = validation.strictObject({ wordsReached: validation.number().int().nonnegative() });

/** How far one reader's browser says they have read. */
export type ReadingBeat = Readonly<validation.infer<typeof readingBeatSchema>>;

/** One Writer's reading of one Story, kept across visits. */
export type ReadingProgress = Readonly<{
  wordsReached: number;
  milliseconds: number;
  lastBeatAt: number | null;
  isFinished: boolean;
}>;

/** The progress of a reader who has not opened the Story. */
export const NOT_READ: ReadingProgress = { wordsReached: 0, milliseconds: 0, lastBeatAt: null, isFinished: false };

/** One beat, the Story's length, and the server's time. */
export type Reading = Readonly<{ beat: ReadingBeat; storyWords: number; at: number }>;

/** What a beat earned, and whether it finished a long Story. */
export type ReadingCredit = Readonly<{ progress: ReadingProgress; milliseconds: number; finishedLongStory: boolean }>;

// The first beat, and one after a long gap, credit nothing.
function timeInView(progress: ReadingProgress, beatTime: number): number {
  const sinceLastBeat = progress.lastBeatAt === null ? 0 : beatTime - progress.lastBeatAt;
  const wasInView = sinceLastBeat >= 0 && sinceLastBeat <= BEAT_GAP_CAP_MILLISECONDS;
  return wasInView ? sinceLastBeat : 0;
}

/** Credit one beat: at most a Story's slow-reading length, once. */
export function creditReading(progress: ReadingProgress, reading: Reading): ReadingCredit {
  const wordsReached = Math.max(progress.wordsReached, Math.min(reading.beat.wordsReached, reading.storyWords));
  const timeLeft = Math.max(0, wordsReached * SLOW_WORD_MILLISECONDS - progress.milliseconds);
  const credited = Math.min(timeInView(progress, reading.at), timeLeft);
  const milliseconds = progress.milliseconds + credited;
  const hasReadItAll = wordsReached >= reading.storyWords && milliseconds >= reading.storyWords * FAST_WORD_MILLISECONDS;
  const finishedNow = hasReadItAll && !progress.isFinished;
  return {
    progress: { wordsReached, milliseconds, lastBeatAt: reading.at, isFinished: progress.isFinished || hasReadItAll },
    milliseconds: credited,
    finishedLongStory: finishedNow && reading.storyWords >= LONG_STORY_WORDS,
  };
}
