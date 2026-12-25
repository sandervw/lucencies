// The open achievements and Story badges; hidden ones live in the database.

import * as validation from "zod";

import { COUNT_NAMES, MINUTE, countOf, type CountName, type Counts } from "./counts";
import type { StoryCounts } from "./writing-credit";

const HOUR = 60 * MINUTE;

/** The categories, in the order the Achievements page shows them. */
export const CATEGORIES = ["writingTime", "readingTime", "words", "stories", "templates", "social"] as const;

/** One category of achievements. */
export type Category = (typeof CATEGORIES)[number];

/** The tiers, from the most common to the rarest. */
export const TIERS = ["common", "uncommon", "rare", "legendary"] as const;

/** An achievement's hand-set rarity. */
export type Tier = (typeof TIERS)[number];

/** Each tier as the Achievements page names it. */
export const TIER_NAMES: Readonly<Record<Tier, string>> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  legendary: "Legendary",
};

const achievementSchema = validation.strictObject({
  id: validation.string().min(1),
  category: validation.enum(CATEGORIES),
  name: validation.string().min(1),
  earnedBy: validation.string().min(1),
  tier: validation.enum(TIERS),
  counts: validation.array(validation.string().refine((name) => COUNT_NAMES.includes(name), "names no count")).min(1),
  threshold: validation.number().positive(),
});

/** An achievement: earned once its counts, summed, reach its threshold. */
export type Achievement = Readonly<validation.infer<typeof achievementSchema>>;

type Listing = readonly [id: string, name: string, earnedBy: string, tier: Tier, count: CountName, threshold: number];

const listed = (category: Category, listings: readonly Listing[]): Achievement[] =>
  listings.map(([id, name, earnedBy, tier, count, threshold]) => ({
    id,
    category,
    name,
    earnedBy,
    tier,
    counts: [count],
    threshold,
  }));

/** Every open achievement, in the order its category shows it. */
export const OPEN_ACHIEVEMENTS: readonly Achievement[] = [
  ...listed("writingTime", [
    ["moment", "Moment", "1 minute of Writing time", "common", "writingMilliseconds", MINUTE],
    ["sitting", "Sitting", "10 minutes of Writing time", "common", "writingMilliseconds", 10 * MINUTE],
    ["hour-well-spent", "Hour well spent", "1 hour of Writing time", "uncommon", "writingMilliseconds", HOUR],
    ["working-day", "Working day", "10 hours of Writing time", "uncommon", "writingMilliseconds", 10 * HOUR],
    ["season", "Season", "100 hours of Writing time", "rare", "writingMilliseconds", 100 * HOUR],
    ["vocation", "Vocation", "1,000 hours of Writing time", "legendary", "writingMilliseconds", 1000 * HOUR],
    ["settled-in", "Settled in", "1 hour in one Story", "uncommon", "bestStoryWritingMilliseconds", HOUR],
    ["devoted", "Devoted", "25 hours in one Story", "rare", "bestStoryWritingMilliseconds", 25 * HOUR],
  ]),
  ...listed("readingTime", [
    ["glance", "Glance", "1 minute of Reading time", "common", "readingMilliseconds", MINUTE],
    ["chapter", "Chapter", "10 minutes of Reading time", "common", "readingMilliseconds", 10 * MINUTE],
    ["evening-in", "Evening in", "1 hour of Reading time", "uncommon", "readingMilliseconds", HOUR],
    ["bookworm", "Bookworm", "10 hours of Reading time", "rare", "readingMilliseconds", 10 * HOUR],
    ["librarian", "Librarian", "100 hours of Reading time", "legendary", "readingMilliseconds", 100 * HOUR],
  ]),
  ...listed("words", [
    ["first-word", "First word", "Type 1 word", "common", "typedWords", 1],
    ["first-line", "First line", "Type 10 words", "common", "typedWords", 10],
    ["paragraph", "Paragraph", "Type 100 words", "common", "typedWords", 100],
    ["scene", "Scene", "Type 1,000 words", "uncommon", "typedWords", 1000],
    ["short-story", "Short story", "Type 10,000 words", "uncommon", "typedWords", 10_000],
    ["novelist", "Novelist", "Type 100,000 words", "rare", "typedWords", 100_000],
    ["author", "Author", "Type 1,000,000 words", "legendary", "typedWords", 1_000_000],
    ["under-way", "Under way", "Type 1,000 words in one Story", "uncommon", "bestStoryTypedWords", 1000],
    ["long-haul", "Long haul", "Type 50,000 words in one Story", "rare", "bestStoryTypedWords", 50_000],
  ]),
  ...listed("stories", [
    ["once-upon-a-time", "Once upon a time", "Start 1 Story", "common", "storiesStarted", 1],
    ["full-desk", "Full desk", "Start 10 Stories", "uncommon", "storiesStarted", 10],
    ["prolific", "Prolific", "Start 50 Stories", "rare", "storiesStarted", 50],
    ["out-in-the-world", "Out in the world", "Publish 1 Story", "common", "storiesPublished", 1],
    ["small-press", "Small press", "Publish 5 different Stories", "uncommon", "storiesPublished", 5],
    ["back-catalogue", "Back catalogue", "Publish 25 different Stories", "rare", "storiesPublished", 25],
  ]),
  ...listed("templates", [
    ["blueprint", "Blueprint", "Create 1 Template", "common", "templatesCreated", 1],
    ["toolbox", "Toolbox", "Create 10 Templates", "uncommon", "templatesCreated", 10],
    ["by-the-book", "By the book", "Start or add from a Template once", "common", "templatesUsed", 1],
    ["creature-of-habit", "Creature of habit", "Start or add from a Template 25 times", "uncommon", "templatesUsed", 25],
    ["pass-it-on", "Pass it on", "Share 1 Template", "common", "templatesShared", 1],
  ]),
  ...listed("social", [
    ["kind-word", "Kind word", "Give 1 like", "common", "likesGiven", 1],
    ["generous", "Generous", "Give 25 likes", "common", "likesGiven", 25],
    ["patron", "Patron", "Give 100 likes", "common", "likesGiven", 100],
    ["first-reader", "First reader", "Receive 1 like", "common", "likesReceived", 1],
    ["following", "Following", "Receive 25 likes", "common", "likesReceived", 25],
    ["beloved", "Beloved", "Receive 250 likes", "common", "likesReceived", 250],
    ["borrowed", "Borrowed", "Another Writer copies a Template of yours", "uncommon", "templateCopiesReceived", 1],
    ["standard-issue", "Standard issue", "Other Writers copy your Templates 25 times", "rare", "templateCopiesReceived", 25],
  ]),
];

/** A hidden achievement as the database holds it, picture included. */
export const hiddenAchievementSchema = achievementSchema.extend({
  shapePath: validation.string().min(1),
  inkPath: validation.string().min(1),
});

/** An achievement only its holders are told about. */
export type HiddenAchievement = Readonly<validation.infer<typeof hiddenAchievementSchema>>;

/** The achievements the counts have earned and the Writer lacks. */
export function newlyEarned<Listed extends Achievement>(
  achievements: readonly Listed[],
  counts: Counts,
  heldIds: ReadonlySet<string>,
): Listed[] {
  const reached = (achievement: Achievement): number =>
    achievement.counts.reduce((sum, name) => sum + countOf(counts, name), 0);
  return achievements.filter((achievement) => !heldIds.has(achievement.id) && reached(achievement) >= achievement.threshold);
}

/** A badge one Story earns; it has a name and no tier. */
export type StoryBadge = Readonly<{
  id: string;
  category: Category;
  name: string;
  earnedBy: string;
  count: keyof StoryCounts;
  threshold: number;
}>;

type BadgeListing = readonly [id: string, name: string, earnedBy: string, threshold: number];

const badges = (category: Category, count: keyof StoryCounts, listings: readonly BadgeListing[]): StoryBadge[] =>
  listings.map(([id, name, earnedBy, threshold]) => ({ id, category, name, earnedBy, count, threshold }));

/** Every Story badge, in the order a Story shows them. */
export const STORY_BADGES: readonly StoryBadge[] = [
  ...badges("words", "typedWords", [
    ["seedling", "Seedling", "Type 100 words in a Story", 100],
    ["sapling", "Sapling", "Type 1,000 words in a Story", 1000],
    ["tree", "Tree", "Type 10,000 words in a Story", 10_000],
    ["old-growth", "Old growth", "Type 50,000 words in a Story", 50_000],
  ]),
  ...badges("writingTime", "writingMilliseconds", [
    ["first-light", "First light", "1 hour in a Story", HOUR],
    ["full-day", "Full day", "10 hours in a Story", 10 * HOUR],
    ["long-season", "Long season", "100 hours in a Story", 100 * HOUR],
  ]),
  ...badges("stories", "publishes", [["in-the-open", "In the open", "Publish a Story", 1]]),
  ...badges("social", "likesReceived", [
    ["noticed", "Noticed", "1 like on a Story", 1],
    ["liked", "Liked", "10 likes on a Story", 10],
    ["loved", "Loved", "100 likes on a Story", 100],
  ]),
];

/** True once a Story's counts reach the badge. */
export const holdsBadge = (story: StoryCounts, badge: StoryBadge): boolean => story[badge.count] >= badge.threshold;

/** The badges a Story's counts have earned. */
export const storyBadgesOf = (story: StoryCounts): StoryBadge[] => STORY_BADGES.filter((badge) => holdsBadge(story, badge));

/** The badges the Sample shows: the first of each kind. */
export const SAMPLE_BADGES: readonly StoryBadge[] = STORY_BADGES.filter(
  (badge) => badge === STORY_BADGES.find((other) => other.count === badge.count),
);
