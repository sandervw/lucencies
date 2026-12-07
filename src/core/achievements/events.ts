// What a Writer does that a count records.

import { atLeast, raised, type CountName } from "./counts";
import type { WriterStats } from "./writing-credit";

/** One change to a Writer's stats. */
export type StatsChange = (stats: WriterStats) => WriterStats;

const counting =
  (name: CountName): StatsChange =>
  (stats) => ({ ...stats, counts: raised(stats.counts, name, 1) });

const lifting = (stats: WriterStats, name: CountName, value: number): WriterStats => ({
  ...stats,
  counts: atLeast(stats.counts, name, value),
});

/** A Story was started: empty, from a Template, or from a file. */
export const storyStarted = counting("storiesStarted");

/** A Template was created, or imported from a file. */
export const templateCreated = counting("templatesCreated");

/** A Story was started from a Template, or added to from one. */
export const templateUsed = counting("templatesUsed");

/** A Template gained a Share link. */
export const templateShared = counting("templatesShared");

/** The Writer liked a Share link for the first time. */
export const likeGiven = counting("likesGiven");

/** Another Writer liked one of this Writer's Share links. */
export const likeReceived = counting("likesReceived");

/** Another Writer copied one of this Writer's Templates. */
export const templateCopied = counting("templateCopiesReceived");

/** Typing took a Leaf to exactly its Word limit, once a Leaf. */
export const leafFilled = counting("leavesFilled");

/** A Node's own tally, as the Trees context reads it. */
export type Filling = Readonly<{ isLeaf: boolean; wordCount: number; wordLimit: number | undefined }>;

/** True for a Leaf that holds exactly its Word limit. */
export const isFilledExactly = (filling: Filling): boolean => filling.isLeaf && filling.wordCount === filling.wordLimit;

/** The Writer read a long published Story to its end. */
export const longStoryFinished = counting("longStoriesFinished");

/** A Story was published; only its first time counts a Story. */
export function storyPublished(stats: WriterStats, publishesBefore: number): WriterStats {
  const republished = lifting(stats, "mostRepublishes", publishesBefore);
  return publishesBefore === 0 ? counting("storiesPublished")(republished) : republished;
}

/** A Leaf holding this many words was binned. */
export const leafBinned = (stats: WriterStats, words: number): WriterStats => lifting(stats, "largestLeafBinned", words);

/** Every Leaf of a Story with this many Typed words is Done. */
export const storyDone = (stats: WriterStats, typedWords: number): WriterStats =>
  lifting(stats, "bestDoneStoryWords", typedWords);

/** Reading time was credited. */
export const readingCredited = (stats: WriterStats, milliseconds: number): WriterStats => ({
  ...stats,
  counts: raised(stats.counts, "readingMilliseconds", milliseconds),
});
