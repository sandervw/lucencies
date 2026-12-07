// Writing time and Typed words, credited by the server's clock.

import * as validation from "zod";

import { atLeast, hourCountName, raised, type Counts } from "./counts";

const MINUTE = 60_000;
// The most one beat may credit, however long it claims.
const BEAT_CAP_MILLISECONDS = 30_000;
const WORDS_A_MINUTE_CAP = 200;
// Unused allowance is kept only this far.
const WORD_ALLOWANCE_CAP = 50;
// Lets a first short word count before any time has.
const STARTING_WORD_ALLOWANCE = 2;
const BLOCK_MILLISECONDS = 15 * MINUTE;

/** What a browser claims with a save: time, words, its zone. */
export const writingBeatSchema = validation.strictObject({
  activeMilliseconds: validation.number().int().nonnegative(),
  typedWords: validation.number().int().nonnegative(),
  /** Minutes from local time to UTC, as a browser gives them. */
  offsetMinutes: validation.number().int().min(-900).max(900),
});

/** One browser's claim of Writing time and Typed words. */
export type WritingBeat = Readonly<validation.infer<typeof writingBeatSchema>>;

const clockSchema = validation.object({
  lastBeatAt: validation.number().nullable().default(null),
  wordAllowance: validation.number().default(STARTING_WORD_ALLOWANCE),
  lastDay: validation.number().nullable().default(null),
  streakDays: validation.number().default(0),
  dayMilliseconds: validation.number().default(0),
  lastMonth: validation.number().nullable().default(null),
  blockMilliseconds: validation.number().default(0),
  blockWords: validation.number().default(0),
  lastReadingAt: validation.number().nullable().default(null),
});

/** A Writer's stored counts, and the clock that credits time. */
export const writerStatsSchema = validation.object({
  counts: validation.record(validation.string(), validation.number()),
  clock: clockSchema,
});

/** A Writer's counts, and the clock for writing and reading. */
export type WriterStats = Readonly<validation.infer<typeof writerStatsSchema>>;

/** The stats of a Writer who has done nothing yet. */
export const FRESH_STATS: WriterStats = writerStatsSchema.parse({ counts: {}, clock: {} });

/** The Writer's local time at a beat; months count across years. */
export type LocalTime = Readonly<{ day: number; hour: number; month: number; isNewYearDay: boolean }>;

/** A Story's own counts; each only goes up. */
export type StoryCounts = Readonly<{
  typedWords: number;
  writingMilliseconds: number;
  likesReceived: number;
  publishes: number;
}>;

/** The counts of a Story nothing has happened to. */
export const FRESH_STORY_COUNTS: StoryCounts = { typedWords: 0, writingMilliseconds: 0, likesReceived: 0, publishes: 0 };

/** One beat on one Story, timed by the server. */
export type Writing = Readonly<{ beat: WritingBeat; story: StoryCounts; at: number; local: LocalTime }>;

/** What a beat earned: for the Writer's stats and the Story's. */
export type WritingCredit = Readonly<{ stats: WriterStats; milliseconds: number; words: number }>;

type Credit = Readonly<{ milliseconds: number; words: number }>;

// Never more than the time since the last beat.
function creditedMilliseconds(stats: WriterStats, writing: Writing): number {
  const { lastBeatAt } = stats.clock;
  const sinceLastBeat = lastBeatAt === null ? BEAT_CAP_MILLISECONDS : Math.max(0, writing.at - lastBeatAt);
  return Math.min(writing.beat.activeMilliseconds, sinceLastBeat, BEAT_CAP_MILLISECONDS);
}

function withTotals(counts: Counts, credit: Credit, story: StoryCounts): Counts {
  const timed = raised(counts, "writingMilliseconds", credit.milliseconds);
  const worded = raised(timed, "typedWords", credit.words);
  const storyTime = story.writingMilliseconds + credit.milliseconds;
  return atLeast(atLeast(worded, "bestStoryWritingMilliseconds", storyTime), "bestStoryTypedWords", story.typedWords + credit.words);
}

// The day's first credit: its streak, and the break before it.
function onNewDay(stats: WriterStats, local: LocalTime, daysSince: number | undefined): WriterStats {
  const streakDays = daysSince === 1 ? stats.clock.streakDays + 1 : 1;
  const streaked = atLeast(stats.counts, "longestStreakDays", streakDays);
  const rested = atLeast(streaked, "longestBreakDays", (daysSince ?? 1) - 1);
  const counts = local.isNewYearDay ? raised(rested, "newYearDays", 1) : rested;
  return { counts, clock: { ...stats.clock, lastDay: local.day, streakDays, dayMilliseconds: 0 } };
}

function withDay(stats: WriterStats, local: LocalTime, milliseconds: number): WriterStats {
  const { lastDay } = stats.clock;
  const daysSince = lastDay === null ? undefined : local.day - lastDay;
  // A clock set back stays on the last day written.
  const isSameDay = daysSince !== undefined && daysSince <= 0;
  const dated = isSameDay ? stats : onNewDay(stats, local, daysSince);
  const dayMilliseconds = dated.clock.dayMilliseconds + milliseconds;
  const hourly = raised(dated.counts, hourCountName(local.hour), milliseconds);
  return {
    counts: atLeast(hourly, "bestDayMilliseconds", dayMilliseconds),
    clock: { ...dated.clock, dayMilliseconds },
  };
}

function withMonth(stats: WriterStats, local: LocalTime): WriterStats {
  const { lastMonth } = stats.clock;
  const isNewMonth = lastMonth === null || local.month > lastMonth;
  if (!isNewMonth) {
    return stats;
  }
  return { counts: raised(stats.counts, "monthsWritten", 1), clock: { ...stats.clock, lastMonth: local.month } };
}

// Words typed inside each block of Writing time, block after block.
function withBlock(stats: WriterStats, credit: Credit): WriterStats {
  const blockMilliseconds = stats.clock.blockMilliseconds + credit.milliseconds;
  const blockWords = stats.clock.blockWords + credit.words;
  const isBlockOver = blockMilliseconds >= BLOCK_MILLISECONDS;
  return {
    counts: atLeast(stats.counts, "bestBlockWords", blockWords),
    clock: {
      ...stats.clock,
      blockMilliseconds: isBlockOver ? 0 : blockMilliseconds,
      blockWords: isBlockOver ? 0 : blockWords,
    },
  };
}

/** Credit one beat: real time only, and words at a person's pace. */
export function creditWriting(stats: WriterStats, writing: Writing): WritingCredit {
  const milliseconds = creditedMilliseconds(stats, writing);
  const earnedAllowance = (milliseconds * WORDS_A_MINUTE_CAP) / MINUTE;
  const wordAllowance = Math.min(WORD_ALLOWANCE_CAP, stats.clock.wordAllowance + earnedAllowance);
  const words = Math.min(writing.beat.typedWords, Math.floor(wordAllowance));
  const credit = { milliseconds, words };
  const totalled: WriterStats = {
    counts: withTotals(stats.counts, credit, writing.story),
    clock: { ...stats.clock, lastBeatAt: writing.at, wordAllowance: wordAllowance - words },
  };
  // A beat that credits no time marks no day.
  const dated = milliseconds === 0 ? totalled : withMonth(withDay(totalled, writing.local, milliseconds), writing.local);
  return { stats: withBlock(dated, credit), milliseconds, words };
}
