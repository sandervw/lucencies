// /api/read: what a Share link shows, to anyone holding its token.

import { Hono } from "hono";
import * as validation from "zod";

import { mayAddTree, treeCapRefusalFor } from "../../core/accounts/index";
import {
  OWN_WORK_REFUSAL,
  likeGiven,
  likeReceived,
  longStoryFinished,
  readingBeatSchema,
  readingCredited,
  storyBadgesOf,
  templateCopied,
  type ReadingCredit,
  type ShareLinkMarks,
  type WriterStats,
} from "../../core/achievements/index";
import {
  TREE_KIND_NAMES,
  copySharedTemplate,
  publishedPartOf,
  sharedStoryOf,
  sharedTemplateOf,
  type SharedPage,
} from "../../core/trees/index";
import { NOT_FOUND, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { earn, earnerOf, type Earner } from "../earning";
import { storeNewTree } from "../guards/ceilings";
import { limitByAddress } from "../guards/client-address";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter, writerIdOf } from "../guards/session";
import { raiseStoryCounts } from "../stores/achievements";
import { creditReadingBeat, like, unlike } from "../stores/likes";
import { loadMarks, publishedWordCount } from "../stores/share-link-marks";
import { findLiveLink, listPartSummaries, loadPart, type LiveLink } from "../stores/shared-pages";
import { countTrees, loadTree } from "../stores/trees";

const partParameter = validation.coerce.number().int().nonnegative();

const nextId = (): string => crypto.randomUUID();

// A published Story's summary, or the shared Template as it is now.
async function pageOf(token: string, link: LiveLink, database: D1Database): Promise<SharedPage | undefined> {
  if (link.kind === "story") {
    const parts = await listPartSummaries(token, database);
    return sharedStoryOf({ name: link.name, showHeadings: link.showHeadings, parts }, link.penName);
  }
  const template = await loadTree(link.ownerId, database, link.treeId);
  return template === undefined ? undefined : sharedTemplateOf(template, link.penName);
}

const BEAT_BYTE_CAP = 1024;

type Reader = ShareLinkMarks["reader"];

function readerOf(readerId: string | undefined, link: LiveLink): Reader {
  if (readerId === undefined) {
    return "visitor";
  }
  return readerId === link.ownerId ? "owner" : "writer";
}

// A copy counts for the Template's Writer, never their own.
async function earnFromCopy(copier: Earner, templateOwnerId: string | undefined): Promise<void> {
  if (templateOwnerId !== undefined && templateOwnerId !== copier.writerId) {
    await earn({ ...copier, writerId: templateOwnerId }, templateCopied);
  }
}

// The link's badges and likes, as one reader sees them.
async function marksOf(token: string, link: LiveLink, reader: Readonly<{ id: string | undefined; database: D1Database }>) {
  const stored = await loadMarks(token, reader.database, { treeId: link.treeId, readerId: reader.id });
  const marks: ShareLinkMarks = {
    badges: link.kind === "story" ? storyBadgesOf(stored.story).map((badge) => badge.id) : [],
    likeCount: stored.likeCount,
    reader: readerOf(reader.id, link),
    isLiked: stored.isLiked,
  };
  return marks;
}

// A first like counts for both Writers, and for a Story.
async function earnFromLike(liker: Earner, link: LiveLink): Promise<void> {
  await earn(liker, likeGiven);
  await earn({ ...liker, writerId: link.ownerId }, likeReceived);
  if (link.kind === "story") {
    await raiseStoryCounts(liker.database, link.treeId, { likesReceived: 1 });
  }
}

const readingChange = (credit: ReadingCredit) => (stats: WriterStats): WriterStats => {
  const timed = readingCredited(stats, credit.milliseconds);
  return credit.finishedLongStory ? longStoryFinished(timed) : timed;
};

/** Routes mounted at /api/read; reading needs no session. */
export const readRoutes = new Hono<AppEnvironment>()
  .use(async (context, next) => {
    await next();
    context.header("Cache-Control", "no-store");
  })
  .use(limitByAddress)
  .get("/:token", async (context) => {
    const token = context.req.param("token");
    const link = await findLiveLink(token, context.env.DATABASE);
    const page = link === undefined ? undefined : await pageOf(token, link, context.env.DATABASE);
    return page === undefined ? context.json(NOT_FOUND, 404) : context.json(page);
  })
  .get("/:token/parts/:part", async (context) => {
    const token = context.req.param("token");
    const part = partParameter.safeParse(context.req.param("part"));
    if (!part.success) {
      return context.json(NOT_FOUND, 404);
    }
    const link = await findLiveLink(token, context.env.DATABASE);
    if (link?.kind !== "story") {
      return context.json(NOT_FOUND, 404);
    }
    const nodes = await loadPart(token, context.env.DATABASE, part.data);
    if (nodes.length === 0) {
      return context.json(NOT_FOUND, 404);
    }
    return context.json(publishedPartOf(nodes, { showHeadings: link.showHeadings }));
  })
  .post("/:token/copies", requireWriter, async (context) => {
    const database = context.env.DATABASE;
    const link = await findLiveLink(context.req.param("token"), database);
    const template = link?.kind === "template" ? await loadTree(link.ownerId, database, link.treeId) : undefined;
    if (template === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    const ownerId = context.get("writer").id;
    if (!mayAddTree(await countTrees(ownerId, database, "template"))) {
      return context.json(apiError("tree_cap", treeCapRefusalFor(TREE_KIND_NAMES.template.many)), 409);
    }
    const copied = copySharedTemplate(template, nextId);
    if (!copied.ok) {
      return context.json(apiError("refused", copied.reason), 422);
    }
    const refusal = await storeNewTree(ownerId, database, copied.tree);
    if (refusal !== undefined) {
      return context.json(refusal, 422);
    }
    await earnFromCopy(earnerOf(context), link?.ownerId);
    return context.json(copied.tree, 201);
  })
  .get("/:token/marks", async (context) => {
    const token = context.req.param("token");
    const database = context.env.DATABASE;
    const link = await findLiveLink(token, database);
    if (link === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    return context.json(await marksOf(token, link, { id: await writerIdOf(context), database }));
  })
  .put("/:token/like", requireWriter, async (context) => {
    const token = context.req.param("token");
    const liker = earnerOf(context);
    const link = await findLiveLink(token, liker.database);
    if (link === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    if (link.ownerId === liker.writerId) {
      return context.json(apiError("refused", OWN_WORK_REFUSAL), 422);
    }
    if (await like(liker.writerId, liker.database, { token, now: liker.now })) {
      await earnFromLike(liker, link);
    }
    return context.json(await marksOf(token, link, { id: liker.writerId, database: liker.database }));
  })
  .delete("/:token/like", requireWriter, async (context) => {
    const token = context.req.param("token");
    const database = context.env.DATABASE;
    const writerId = context.get("writer").id;
    const link = await findLiveLink(token, database);
    if (link === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    await unlike(writerId, database, token);
    return context.json(await marksOf(token, link, { id: writerId, database }));
  })
  .post("/:token/reading", requireWriter, capBodySize(BEAT_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, readingBeatSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const token = context.req.param("token");
    const reader = earnerOf(context);
    const link = await findLiveLink(token, reader.database);
    if (link?.kind !== "story") {
      return context.json(NOT_FOUND, 404);
    }
    // Reading your own Story earns nothing.
    if (link.ownerId === reader.writerId) {
      return context.body(null, 204);
    }
    const storyWords = await publishedWordCount(token, reader.database);
    const reading = { treeId: link.treeId, beat: body.value, storyWords, now: reader.now };
    const credit = await creditReadingBeat(reader.writerId, reader.database, reading);
    if (credit !== undefined && (credit.milliseconds > 0 || credit.finishedLongStory)) {
      await earn(reader, readingChange(credit));
    }
    return context.body(null, 204);
  });
