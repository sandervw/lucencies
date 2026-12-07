// What a stored change earns: the steps routes run after their write.

import type { Context } from "hono";

import {
  WRITING_BEAT_HEADER,
  isFilledExactly,
  leafBinned,
  leafFilled,
  storyDone,
  storyPublished,
  storyStarted,
  templateCreated,
  templateUsed,
  writingBeatSchema,
  type HiddenAchievement,
  type LocalTime,
  type NamedBadge,
  type StatsChange,
  type WritingBeat,
} from "../core/achievements/index";
import { isLeaf, kindMadeBy, placeOf, talliesOf, type Edit, type NewTree, type Tree } from "../core/trees/index";
import type { AppEnvironment } from "./app-environment";
import { parseText, type Parsed } from "./guards/request-body";
import { isLocalHost } from "./hosts";
import { changeStats, creditBeat, markLeafFilled, raiseStoryCounts, storyCountsOf, type Moment } from "./stores/achievements";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MONTHS_IN_A_YEAR = 12;

// A local host's own hidden achievement, for UC-93; never deployed.
const TEST_SECRET: HiddenAchievement = {
  id: "local-test-secret",
  category: "stories",
  name: "Test secret",
  earnedBy: "Start 3 Stories",
  tier: "rare",
  counts: ["storiesStarted"],
  threshold: 3,
  shapePath: "M50 8L60.6 35.4L89.9 37L67.1 55.6L74.7 84L50 68L25.3 84L32.9 55.6L10.1 37L39.4 35.4Z",
  inkPath:
    "M50 4L62.3 33L93.7 35.8L70 56.5L77 87.2L50 71L23 87.2L30 56.5L6.3 35.8L37.7 33Z" +
    "M50 8L60.6 35.4L89.9 37L67.1 55.6L74.7 84L50 68L25.3 84L32.9 55.6L10.1 37L39.4 35.4Z",
};

/** Who earns, in which database, and when. */
export type Earner = Moment & Readonly<{ writerId: string; database: D1Database }>;

/** The Worker's time now, and a local host's hidden achievement. */
export const momentOf = (context: Context<AppEnvironment>): Moment => ({
  now: Date.now(),
  local: isLocalHost(context.req.url) ? [TEST_SECRET] : [],
});

/** The signed-in Writer as the one who earns. */
export const earnerOf = (context: Context<AppEnvironment>): Earner => ({
  ...momentOf(context),
  writerId: context.get("writer").id,
  database: context.env.DATABASE,
});

/** Change the earner's stats and award what that earns. */
export const earn = (earner: Earner, change: StatsChange): Promise<void> =>
  changeStats(earner.writerId, earner.database, { now: earner.now, local: earner.local, change });

/** A new Tree: a Story started, or a Template created. */
export function earnFromNewTree(earner: Earner, start: NewTree): Promise<void> {
  if (kindMadeBy(start) === "template") {
    return earn(earner, templateCreated);
  }
  return earn(earner, start.from === "template" ? (stats) => templateUsed(storyStarted(stats)) : storyStarted);
}

/** An Edit as stored: the outline before and after it. */
export type StoredEdit = Readonly<{ before: Tree; after: Tree; edit: Edit }>;

async function earnFromDone(earner: Earner, story: Tree): Promise<void> {
  const isAllDone = talliesOf(story).get(story.root.id)?.isDone === true;
  const counts = isAllDone ? await storyCountsOf(earner.writerId, earner.database, story.id) : undefined;
  if (counts !== undefined) {
    await earn(earner, (stats) => storyDone(stats, counts.typedWords));
  }
}

async function earnFromBinned(earner: Earner, story: Tree, nodeId: string): Promise<void> {
  const place = placeOf(story, nodeId);
  if (place !== undefined && isLeaf(story.kind, place) && place.node.wordCount > 0) {
    await earn(earner, (stats) => leafBinned(stats, place.node.wordCount));
  }
}

// A stored Edit of a Story: a binned Leaf, or all Done.
async function earnFromEdit(earner: Earner, stored: StoredEdit): Promise<void> {
  const { before, after, edit } = stored;
  if (before.kind !== "story") {
    return;
  }
  if (edit.type === "remove") {
    await earnFromBinned(earner, before, edit.nodeId);
  }
  if (edit.type === "setDone" && edit.done) {
    await earnFromDone(earner, after);
  }
}

/** The beat a save carries, if any; a broken one is refused. */
export function beatOf(request: Request): Parsed<WritingBeat | undefined> {
  const header = request.headers.get(WRITING_BEAT_HEADER);
  return header === null ? { ok: true, value: undefined } : parseText(header, writingBeatSchema);
}

// A beat rides only on a Story's text or name.
const takesBeat = (stored: StoredEdit): boolean =>
  stored.before.kind === "story" && (stored.edit.type === "setText" || stored.edit.type === "rename");

// The Writer's own day, hour, and month, from their zone's offset.
function localTimeAt(now: number, offsetMinutes: number): LocalTime {
  const local = new Date(now - offsetMinutes * MINUTE);
  return {
    day: Math.floor(local.getTime() / DAY),
    hour: local.getUTCHours(),
    month: local.getUTCFullYear() * MONTHS_IN_A_YEAR + local.getUTCMonth(),
    isNewYearDay: local.getUTCMonth() === 0 && local.getUTCDate() === 1,
  };
}

// Typing that takes a Leaf to its limit counts once a Leaf.
async function fillingChange(earner: Earner, stored: StoredEdit, beat: WritingBeat): Promise<StatsChange> {
  const { after, edit } = stored;
  const unchanged: StatsChange = (stats) => stats;
  if (edit.type !== "setText" || beat.typedWords === 0) {
    return unchanged;
  }
  const tally = talliesOf(after).get(edit.nodeId);
  const isFilled = tally !== undefined && isFilledExactly(tally);
  const isFirstTime = isFilled && (await markLeafFilled(earner.writerId, earner.database, edit.nodeId));
  return isFirstTime ? leafFilled : unchanged;
}

type Credited = Readonly<{ earned: number; badges: NamedBadge[] }>;

async function creditEdit(earner: Earner, stored: StoredEdit, beat: WritingBeat): Promise<Credited> {
  return creditBeat(earner.writerId, earner.database, {
    now: earner.now,
    local: earner.local,
    treeId: stored.after.id,
    beat,
    localTime: localTimeAt(earner.now, beat.offsetMinutes),
    also: await fillingChange(earner, stored, beat),
  });
}

/** After an Edit is stored: what it earns, and its beat's credit. */
export async function earnFromStored(
  earner: Earner,
  stored: StoredEdit,
  beat: WritingBeat | undefined,
): Promise<Credited | undefined> {
  await earnFromEdit(earner, stored);
  return beat !== undefined && takesBeat(stored) ? creditEdit(earner, stored, beat) : undefined;
}

/** A Story was published: its own count, then the Writer's. */
export async function earnFromPublish(earner: Earner, treeId: string): Promise<void> {
  const story = await raiseStoryCounts(earner.database, treeId, { publishes: 1 });
  await earn(earner, (stats) => storyPublished(stats, story.publishes - 1));
}
