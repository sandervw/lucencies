// The counts every achievement rule reads; each only goes up.

const NAMED_COUNTS = [
  "writingMilliseconds",
  "readingMilliseconds",
  "typedWords",
  "bestStoryWritingMilliseconds",
  "bestStoryTypedWords",
  "storiesStarted",
  "storiesPublished",
  "templatesCreated",
  "templatesUsed",
  "templatesShared",
  "likesGiven",
  "likesReceived",
  "templateCopiesReceived",
  "longestStreakDays",
  "bestDayMilliseconds",
  "longestBreakDays",
  "bestBlockWords",
  "leavesFilled",
  "largestLeafBinned",
  "longStoriesFinished",
  "mostRepublishes",
  "newYearDays",
  "monthsWritten",
  "bestDoneStoryWords",
] as const;

/** One minute, in the milliseconds a time count holds. */
export const MINUTE = 60_000;

const HOURS_IN_A_DAY = 24;

type HourCountName = `writingHour${number}`;

/** The count of Writing time in one local hour of the day. */
export const hourCountName = (hour: number): HourCountName => `writingHour${hour}`;

/** A count's name. */
export type CountName = (typeof NAMED_COUNTS)[number] | HourCountName;

/** Every count a rule may read. */
export const COUNT_NAMES: readonly string[] = [
  ...NAMED_COUNTS,
  ...Array.from({ length: HOURS_IN_A_DAY }, (_, hour) => hourCountName(hour)),
];

/** A Writer's counts by name; a missing one is zero. */
export type Counts = Readonly<Record<string, number>>;

/** One count's value. */
export const countOf = (counts: Counts, name: string): number => counts[name] ?? 0;

/** The counts with one raised by an amount. */
export const raised = (counts: Counts, name: CountName, amount: number): Counts => ({
  ...counts,
  [name]: countOf(counts, name) + amount,
});

/** The counts with one lifted to a value, if it was lower. */
export const atLeast = (counts: Counts, name: CountName, value: number): Counts => ({
  ...counts,
  [name]: Math.max(countOf(counts, name), value),
});
