// What a Writer does that a count records.

import { atLeast, raised, type CountName } from "./counts";
import type { StoryCounts, WriterStats } from "./writing-credit";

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

/** Typing made a Filled leaf, once a Leaf. */
export const leafFilled = counting("leavesFilled");

/** A new Tree, in plain values: its kind and its source. */
export type Started = Readonly<{ kind: string; from: string }>;

/** What a new Tree earns; a Story from a Template counts twice. */
export function newTreeChange(started: Started): StatsChange {
  if (started.kind === "template") {
    return templateCreated;
  }
  return started.from === "template" ? (stats) => templateUsed(storyStarted(stats)) : storyStarted;
}

/** What a first like adds to a Story's counts. */
export const storyCountsFromLike = (linkKind: string): Partial<StoryCounts> | undefined =>
  linkKind === "story" ? { likesReceived: 1 } : undefined;

/** A stored Edit, in plain values a shell reads from the Tree. */
export type StoredEdit = Readonly<{ treeKind: string; editType: string }>;

const isStoryEdit = (stored: StoredEdit, editType: string): boolean =>
  stored.treeKind === "story" && stored.editType === editType;

/** True for a save that may carry a beat. */
export const carriesBeat = (stored: StoredEdit): boolean => isStoryEdit(stored, "setText") || isStoryEdit(stored, "rename");

/** A Node's tally after a save, and its beat's credited words. */
export type TypedInto = StoredEdit & Readonly<{ isLeaf: boolean; wordCount: number; wordLimit: number | undefined; creditedWords: number }>;

/** True when credited typing left a Leaf at exactly its Word limit. */
export const isFilledLeaf = (typed: TypedInto): boolean =>
  isStoryEdit(typed, "setText") && typed.creditedWords > 0 && typed.isLeaf && typed.wordCount === typed.wordLimit;

/** A Node an Edit binned, as it stood before. */
export type Binned = StoredEdit & Readonly<{ isLeaf: boolean; wordCount: number }>;

/** What binning earns: only a Story's Leaf that held words counts. */
export function binChange(binned: Binned): StatsChange | undefined {
  const isCounted = isStoryEdit(binned, "remove") && binned.isLeaf && binned.wordCount > 0;
  return isCounted ? (stats) => lifting(stats, "largestLeafBinned", binned.wordCount) : undefined;
}

/** A Done tick, and whether every Leaf is now Done. */
export type Ticked = StoredEdit & Readonly<{ isTicked: boolean; isAllDone: boolean }>;

/** True when a tick finished a Story. */
export const finishesStory = (ticked: Ticked): boolean => isStoryEdit(ticked, "setDone") && ticked.isTicked && ticked.isAllDone;

/** A Story was published; only its first time counts a Story. */
export function storyPublished(stats: WriterStats, publishesBefore: number): WriterStats {
  const republished = lifting(stats, "mostRepublishes", publishesBefore);
  return publishesBefore === 0 ? counting("storiesPublished")(republished) : republished;
}

/** Every Leaf of a Story with this many Typed words is Done. */
export const storyDone = (stats: WriterStats, typedWords: number): WriterStats =>
  lifting(stats, "bestDoneStoryWords", typedWords);

/** One reading beat's credit, and the server's time at it. */
export type Read = Readonly<{ milliseconds: number; finishedLongStory: boolean; at: number }>;

// Reading in many tabs earns one stretch of time.
function readingCredited(stats: WriterStats, read: Read): WriterStats {
  const sinceLastCredit = read.at - (stats.clock.lastReadingAt ?? Number.NEGATIVE_INFINITY);
  const milliseconds = Math.max(0, Math.min(read.milliseconds, sinceLastCredit));
  const timed = {
    counts: raised(stats.counts, "readingMilliseconds", milliseconds),
    clock: { ...stats.clock, lastReadingAt: read.at },
  };
  return read.finishedLongStory ? counting("longStoriesFinished")(timed) : timed;
}

/** What a reading beat earns; undefined when it earned nothing. */
export const readingChange = (read: Read): StatsChange | undefined =>
  read.milliseconds > 0 || read.finishedLongStory ? (stats) => readingCredited(stats, read) : undefined;
