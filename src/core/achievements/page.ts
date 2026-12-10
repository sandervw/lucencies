// What the API answers about achievements, badges, and likes.

import * as validation from "zod";

import { countOf, type Counts } from "./counts";
import {
  CATEGORIES,
  OPEN_ACHIEVEMENTS,
  STORY_BADGES,
  TIERS,
  holdsBadge,
  storyBadgesOf,
  type Achievement,
  type Category,
  type HiddenAchievement,
} from "./open-list";
import type { StoryCounts } from "./writing-credit";

/*============================================
  AN AWARD: one achievement as a Writer sees it
  ============================================*/

// An open badge is a drawn symbol; a found one brings paths.
const pictureSchema = validation.discriminatedUnion("kind", [
  validation.strictObject({ kind: validation.literal("open"), symbol: validation.string() }),
  validation.strictObject({ kind: validation.literal("found"), shapePath: validation.string(), inkPath: validation.string() }),
]);

const awardSchema = validation.strictObject({
  id: validation.string(),
  name: validation.string(),
  earnedBy: validation.string(),
  tier: validation.enum(TIERS),
  picture: pictureSchema,
  /** When it was earned; null while it is still to earn. */
  earnedAt: validation.number().nullable(),
});

/** One achievement on the page or in a notice. */
export type Award = Readonly<validation.infer<typeof awardSchema>>;

/** An achievement a Writer may see, open or found. */
export type ShownAchievement = Achievement | HiddenAchievement;

const pictureOf = (achievement: ShownAchievement): Award["picture"] =>
  "shapePath" in achievement
    ? { kind: "found", shapePath: achievement.shapePath, inkPath: achievement.inkPath }
    : { kind: "open", symbol: achievement.id };

/** An achievement as an Award, earned or not. */
export const awardOf = (achievement: ShownAchievement, earnedAt: number | null): Award => ({
  id: achievement.id,
  name: achievement.name,
  earnedBy: achievement.earnedBy,
  tier: achievement.tier,
  picture: pictureOf(achievement),
  earnedAt,
});

/*============================================
  TOTALS: each category's count so far, in words
  ============================================*/

const SECOND = 1000;
const SECONDS_IN_A_MINUTE = 60;
const SECONDS_IN_AN_HOUR = 3600;

/** A whole count as shown to a Writer, like 1,204. */
export const formatCount = (amount: number): string => amount.toLocaleString("en-US");

const some = (amount: number, unit: string): string => `${formatCount(amount)} ${unit}${amount === 1 ? "" : "s"}`;

const orNone = (amount: number): string => (amount === 0 ? "none" : formatCount(amount));

// The two largest units, like "3 hours 12 minutes".
function timeText(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / SECOND);
  const units: ReadonlyArray<readonly [number, string]> = [
    [Math.floor(seconds / SECONDS_IN_AN_HOUR), "hour"],
    [Math.floor((seconds % SECONDS_IN_AN_HOUR) / SECONDS_IN_A_MINUTE), "minute"],
    [seconds % SECONDS_IN_A_MINUTE, "second"],
  ];
  const shown = units.filter(([amount]) => amount > 0).slice(0, 2);
  return shown.length === 0 ? "No time yet" : shown.map(([amount, unit]) => some(amount, unit)).join(" ");
}

function storiesText(counts: Counts): string {
  const started = countOf(counts, "storiesStarted");
  return started === 0 ? "None started yet" : `${formatCount(started)} started, ${orNone(countOf(counts, "storiesPublished"))} published`;
}

function templatesText(counts: Counts): string {
  const amounts = ["templatesCreated", "templatesUsed", "templatesShared"].map((name) => countOf(counts, name));
  const [created = 0, used = 0, shared = 0] = amounts;
  const hasNone = amounts.every((amount) => amount === 0);
  return hasNone ? "None created yet" : `${orNone(created)} created, ${orNone(used)} used, ${orNone(shared)} shared`;
}

function socialText(counts: Counts): string {
  const given = countOf(counts, "likesGiven");
  const received = countOf(counts, "likesReceived");
  if (given === 0 && received === 0) {
    return "No likes yet";
  }
  return `${given === 0 ? "No likes" : some(given, "like")} given, ${orNone(received)} received`;
}

function wordsText(counts: Counts): string {
  const words = countOf(counts, "typedWords");
  return words === 0 ? "No words typed yet" : `${some(words, "word")} typed`;
}

type Heading = Readonly<{ name: string; note: string | null; total: (counts: Counts) => string }>;

const HEADINGS: Readonly<Record<Category, Heading>> = {
  writingTime: {
    name: "Writing time",
    note: "Because nothing is more precious than time.",
    total: (counts) => timeText(countOf(counts, "writingMilliseconds")),
  },
  readingTime: { name: "Reading time", note: null, total: (counts) => timeText(countOf(counts, "readingMilliseconds")) },
  words: { name: "Words", note: null, total: wordsText },
  stories: { name: "Stories", note: null, total: storiesText },
  templates: { name: "Templates", note: null, total: templatesText },
  social: { name: "Social", note: null, total: socialText },
};

/*============================================
  THE ACHIEVEMENTS PAGE
  ============================================*/

const shownStoryBadgeSchema = validation.strictObject({
  id: validation.string(),
  name: validation.string(),
  earnedBy: validation.string(),
  /** How many of the Writer's Stories hold it. */
  storiesHolding: validation.number(),
});

/** A Story badge on the page, with how many Stories hold it. */
export type ShownStoryBadge = Readonly<validation.infer<typeof shownStoryBadgeSchema>>;

const categoryCardSchema = validation.strictObject({
  category: validation.enum(CATEGORIES),
  name: validation.string(),
  note: validation.string().nullable(),
  total: validation.string(),
  awards: validation.array(awardSchema),
  /** How many hidden achievements here the Writer has yet to find. */
  darkSlots: validation.number(),
  /** The Story badges, shown after the Writer's own achievements. */
  storyBadges: validation.array(shownStoryBadgeSchema),
});

/** What GET /api/achievements answers. */
export const achievementsPageSchema = validation.strictObject({
  earnedCount: validation.number(),
  categories: validation.array(categoryCardSchema),
});

/** A Writer's Achievements page: every category and its awards. */
export type AchievementsPage = Readonly<validation.infer<typeof achievementsPageSchema>>;

/** What a Writer has: counts, earned dates, and the hidden list. */
export type Standing = Readonly<{
  counts: Counts;
  earnedAt: ReadonlyMap<string, number>;
  hidden: readonly HiddenAchievement[];
}>;

const storyBadgesIn = (category: Category, stories: readonly StoryCounts[]): ShownStoryBadge[] =>
  STORY_BADGES.filter((badge) => badge.category === category).map((badge) => ({
    id: badge.id,
    name: badge.name,
    earnedBy: badge.earnedBy,
    storiesHolding: stories.filter((story) => holdsBadge(story, badge)).length,
  }));

/** Build the page; an unfound hidden achievement is only a number. */
export function achievementsPageOf(standing: Standing, stories: readonly StoryCounts[]): AchievementsPage {
  const { counts, earnedAt, hidden } = standing;
  const found = hidden.filter((achievement) => earnedAt.has(achievement.id));
  const shown: readonly ShownAchievement[] = [...OPEN_ACHIEVEMENTS, ...found];
  const categories = CATEGORIES.map((category) => {
    const heading = HEADINGS[category];
    const inCategory = (achievement: ShownAchievement): boolean => achievement.category === category;
    return {
      category,
      name: heading.name,
      note: heading.note,
      total: heading.total(counts),
      awards: shown.filter(inCategory).map((achievement) => awardOf(achievement, earnedAt.get(achievement.id) ?? null)),
      darkSlots: hidden.filter(inCategory).length - found.filter(inCategory).length,
      storyBadges: storyBadgesIn(category, stories),
    };
  });
  return { earnedCount: earnedAt.size, categories };
}

/*============================================
  NOTICES, STORY BADGES, AND A SHARE LINK'S MARKS
  ============================================*/

/** What GET /api/achievements/notices answers: awards not yet shown. */
export const noticesSchema = validation.strictObject({ notices: validation.array(awardSchema) });

/** What a browser sends once it has shown notices. */
export const seenNoticesSchema = validation.strictObject({ ids: validation.array(validation.string()).max(90) });

const namedBadgeSchema = validation.strictObject({ id: validation.string(), name: validation.string() });

/** One of a Story's badges, as its Owner sees it. */
export type NamedBadge = Readonly<validation.infer<typeof namedBadgeSchema>>;

/** What GET /api/achievements/stories/:treeId answers. */
export const storyBadgesSchema = validation.strictObject({ badges: validation.array(namedBadgeSchema) });

/** What a save answers when it carried a beat. */
export const writingCreditedSchema = validation.strictObject({
  /** How many achievements the beat earned. */
  earned: validation.number(),
  /** The Story's badges after the beat. */
  badges: validation.array(namedBadgeSchema),
});

/** The header a save carries its beat in, as JSON. */
export const WRITING_BEAT_HEADER = "x-writing-beat";

/** Who reads a Share link: its Owner, another Writer, a Visitor. */
export const READERS = ["visitor", "owner", "writer"] as const;

/** What a Share link's page shows besides the work: badges and likes. */
export const shareLinkMarksSchema = validation.strictObject({
  /** A published Story's badges, as symbols with no names. */
  badges: validation.array(validation.string()),
  likeCount: validation.number(),
  reader: validation.enum(READERS),
  isLiked: validation.boolean(),
});

/** A Share link's badges and likes, for the one reading it. */
export type ShareLinkMarks = Readonly<validation.infer<typeof shareLinkMarksSchema>>;

/** One who opens a Share link. */
export type Reader = (typeof READERS)[number];

/** Who a reader is to the Owner; no id means a Visitor. */
export function readerOf(readerId: string | undefined, ownerId: string): Reader {
  if (readerId === undefined) {
    return "visitor";
  }
  return readerId === ownerId ? "owner" : "writer";
}

/** True for the only reader whose like, copy, or reading counts. */
export const isOtherWriter = (reader: Reader): boolean => reader === "writer";

/** A Share link's likes and Story counts, for one reader. */
export type MarkedLink = Readonly<{ isStory: boolean; story: StoryCounts; likeCount: number; isLiked: boolean; reader: Reader }>;

/** What the link's page shows; only a Story has badges. */
export const shareLinkMarksOf = (link: MarkedLink): ShareLinkMarks => ({
  badges: link.isStory ? storyBadgesOf(link.story).map((badge) => badge.id) : [],
  likeCount: link.likeCount,
  reader: link.reader,
  isLiked: link.isLiked,
});

/** The Refusal for a Writer who likes their own work. */
export const OWN_WORK_REFUSAL = "You can't like your own work.";
