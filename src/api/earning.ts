// What a stored change earns: the steps routes run after their write.

import type { Context } from "hono";

import {
  WRITING_BEAT_HEADER,
  binChange,
  carriesBeat,
  finishesStory,
  isFilledLeaf,
  leafFilled,
  storyDone,
  storyPublished,
  storyStarted,
  templateCreated,
  templateUsed,
  writingBeatSchema,
  type LocalTime,
  type NamedBadge,
  type StatsChange,
  type StoredEdit as EditFacts,
  type WritingBeat,
} from "../core/achievements/index";
import { isLeaf, kindMadeBy, placeOf, talliesOf, type Edit, type NewTree, type Tree } from "../core/trees/index";
import type { AppEnvironment } from "./app-environment";
import { parseText, type Parsed } from "./guards/request-body";
import { changeStats, creditBeat, markLeafFilled, raiseStoryCounts, storyCountsOf } from "./stores/achievements";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MONTHS_IN_A_YEAR = 12;

/** Who earns, in which database, and when. */
export type Earner = Readonly<{ writerId: string; database: D1Database; now: number }>;

/** The signed-in Writer as the one who earns, at the Worker's time. */
export const earnerOf = (context: Context<AppEnvironment>): Earner => ({
  writerId: context.get("writer").id,
  database: context.env.DATABASE,
  now: Date.now(),
});

/** Change the earner's stats; answers how many achievements that earned. */
export const earn = (earner: Earner, change: StatsChange): Promise<number> =>
  changeStats(earner.writerId, earner.database, { now: earner.now, change });

/** A new Tree: a Story started, or a Template created. */
export function earnFromNewTree(earner: Earner, start: NewTree): Promise<number> {
  if (kindMadeBy(start) === "template") {
    return earn(earner, templateCreated);
  }
  return earn(earner, start.from === "template" ? (stats) => templateUsed(storyStarted(stats)) : storyStarted);
}

/** An Edit as stored: the outline before and after it. */
export type StoredEdit = Readonly<{ before: Tree; after: Tree; edit: Edit }>;

const factsOf = (stored: StoredEdit): EditFacts => ({ treeKind: stored.before.kind, editType: stored.edit.type });

async function earnFromTick(earner: Earner, stored: StoredEdit): Promise<void> {
  const { after, edit } = stored;
  const isTicked = edit.type === "setDone" && edit.done;
  const isAllDone = after.kind === "story" && talliesOf(after).get(after.root.id)?.isDone === true;
  const counts = finishesStory({ ...factsOf(stored), isTicked, isAllDone })
    ? await storyCountsOf(earner.writerId, earner.database, after.id)
    : undefined;
  if (counts !== undefined) {
    await earn(earner, (stats) => storyDone(stats, counts.typedWords));
  }
}

async function earnFromBinned(earner: Earner, stored: StoredEdit, nodeId: string): Promise<void> {
  const place = placeOf(stored.before, nodeId);
  if (place === undefined) {
    return;
  }
  const binned = { ...factsOf(stored), isLeaf: isLeaf(stored.before.kind, place), wordCount: place.node.wordCount };
  const change = binChange(binned);
  if (change !== undefined) {
    await earn(earner, change);
  }
}

// Hands core what a stored Edit binned or ticked.
async function earnFromEdit(earner: Earner, stored: StoredEdit): Promise<void> {
  const { edit } = stored;
  if (edit.type === "remove") {
    await earnFromBinned(earner, stored, edit.nodeId);
  }
  if (edit.type === "setDone") {
    await earnFromTick(earner, stored);
  }
}

/** The beat a save carries, if any; a broken one is refused. */
export function beatOf(request: Request): Parsed<WritingBeat | undefined> {
  const header = request.headers.get(WRITING_BEAT_HEADER);
  return header === null ? { ok: true, value: undefined } : parseText(header, writingBeatSchema);
}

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

// A Filled leaf counts the first time for each Leaf.
async function earnFromFilling(earner: Earner, stored: StoredEdit, creditedWords: number): Promise<number> {
  const { after, edit } = stored;
  const tally = edit.type === "setText" && after.kind === "story" ? talliesOf(after).get(edit.nodeId) : undefined;
  if (edit.type !== "setText" || tally === undefined) {
    return 0;
  }
  const { isLeaf: isLeafTally, wordCount, wordLimit } = tally;
  const isFilled = isFilledLeaf({ ...factsOf(stored), isLeaf: isLeafTally, wordCount, wordLimit, creditedWords });
  const isFirstTime = isFilled && (await markLeafFilled(earner.writerId, earner.database, edit.nodeId));
  return isFirstTime ? earn(earner, leafFilled) : 0;
}

type Credited = Readonly<{ earned: number; badges: NamedBadge[] }>;

async function creditEdit(earner: Earner, stored: StoredEdit, beat: WritingBeat): Promise<Credited> {
  const { now } = earner;
  const localTime = localTimeAt(now, beat.offsetMinutes);
  const credit = await creditBeat(earner.writerId, earner.database, { now, treeId: stored.after.id, beat, localTime });
  const earnedByFilling = await earnFromFilling(earner, stored, credit.words);
  return { earned: credit.earned + earnedByFilling, badges: credit.badges };
}

/** After an Edit is stored: what it earns, and its beat's credit. */
export async function earnFromStored(
  earner: Earner,
  stored: StoredEdit,
  beat: WritingBeat | undefined,
): Promise<Credited | undefined> {
  await earnFromEdit(earner, stored);
  return beat !== undefined && carriesBeat(factsOf(stored)) ? creditEdit(earner, stored, beat) : undefined;
}

/** A Story was published: its own count, then the Writer's. */
export async function earnFromPublish(earner: Earner, treeId: string): Promise<void> {
  const story = await raiseStoryCounts(earner.database, treeId, { publishes: 1 });
  await earn(earner, (stats) => storyPublished(stats, story.publishes - 1));
}
