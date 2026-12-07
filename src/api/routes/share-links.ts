// /api/share-links: a Writer's Share links, each scoped to its Owner.

import { Hono } from "hono";

import { PEN_NAME_NEEDED, SHARE_LINK_CAP_REFUSAL, mayAddShareLink, mayShare } from "../../core/accounts/index";
import { templateShared } from "../../core/achievements/index";
import { headingsSchema, publishedStoryOf, type Headings, type Tree } from "../../core/trees/index";
import { NOT_FOUND, apiError, type ApiErrorBody } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { earn, earnFromPublish, earnerOf, type Earner } from "../earning";
import { storePublished } from "../guards/ceilings";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import {
  countShareLinks,
  deleteShareLink,
  listShareLinks,
  loadShareLink,
  setShowHeadings,
  shareTemplate,
} from "../stores/share-links";
import { loadTree } from "../stores/trees";
import { planAndWordTotalOf } from "../stores/write-guard";
import { penNameOf } from "../stores/writers";

const BODY_BYTE_CAP = 1024;
const TOKEN_BYTE_COUNT = 16;

// 128 random bits, base64url without padding.
function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTE_COUNT));
  const base64 = btoa(String.fromCharCode(...bytes));
  return base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

type OwnerScope = Readonly<{ ownerId: string; database: D1Database }>;

// A refusal when the Writer may not add one more link.
async function capRefusal(owner: OwnerScope): Promise<ApiErrorBody | undefined> {
  const { ownerId, database } = owner;
  const [{ plan }, linkCount] = await Promise.all([
    planAndWordTotalOf(ownerId, database),
    countShareLinks(ownerId, database),
  ]);
  return mayAddShareLink(plan, linkCount) ? undefined : apiError("share_link_cap", SHARE_LINK_CAP_REFUSAL);
}

// The link's token, kept or new, or why sharing may not start.
async function tokenFor(owner: OwnerScope, treeId: string): Promise<string | ApiErrorBody> {
  const { ownerId, database } = owner;
  if (!mayShare(await penNameOf(ownerId, database))) {
    return apiError("pen_name_needed", PEN_NAME_NEEDED);
  }
  const existing = await loadShareLink(ownerId, database, treeId);
  if (existing !== undefined) {
    return existing.token;
  }
  return (await capRefusal(owner)) ?? newToken();
}

// Publish the Story under its token; a refusal when it may not.
async function publish(owner: OwnerScope, story: Tree, linked: Readonly<{ token: string; headings: Headings }>) {
  const published = publishedStoryOf(story);
  if (!published.ok) {
    return apiError("refused", published.reason);
  }
  const publishing = { treeId: story.id, published, now: Date.now(), ...linked };
  return storePublished(owner.ownerId, owner.database, publishing);
}

// Share the Template; a link that is new counts for its Writer.
async function share(earner: Earner, treeId: string, token: string): Promise<undefined> {
  const isNew = await shareTemplate(earner.writerId, earner.database, { treeId, token, now: earner.now });
  if (isNew) {
    await earn(earner, templateShared);
  }
  return undefined;
}

// Publish the Story; a refusal earns nothing.
async function publishAndEarn(earner: Earner, story: Tree, linked: Readonly<{ token: string; headings: Headings }>) {
  const refusal = await publish({ ownerId: earner.writerId, database: earner.database }, story, linked);
  if (refusal === undefined) {
    await earnFromPublish(earner, story.id);
  }
  return refusal;
}

/** Routes mounted at /api/share-links. */
export const shareLinkRoutes = new Hono<AppEnvironment>()
  .use(requireWriter)
  .get("/", async (context) => {
    const shareLinks = await listShareLinks(context.get("writer").id, context.env.DATABASE);
    return context.json({ shareLinks });
  })
  .put("/:treeId", capBodySize(BODY_BYTE_CAP), async (context) => {
    const owner = { ownerId: context.get("writer").id, database: context.env.DATABASE };
    const treeId = context.req.param("treeId");
    const tree = await loadTree(owner.ownerId, owner.database, treeId);
    if (tree === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    // Only a Story's request has a body: its headings.
    const body = tree.kind === "story" ? await parseBody(context.req.raw, headingsSchema) : undefined;
    if (body?.ok === false) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const token = await tokenFor(owner, treeId);
    if (typeof token !== "string") {
      return context.json(token, 409);
    }
    const earner = earnerOf(context);
    const refusal =
      body === undefined
        ? await share(earner, treeId, token)
        : await publishAndEarn(earner, tree, { token, headings: body.value });
    if (refusal !== undefined) {
      return context.json(refusal, 422);
    }
    return context.json(await loadShareLink(owner.ownerId, owner.database, treeId));
  })
  .patch("/:treeId", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, headingsSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const ownerId = context.get("writer").id;
    const treeId = context.req.param("treeId");
    // Only a published Story has headings to show or hide.
    const link = await loadShareLink(ownerId, context.env.DATABASE, treeId);
    if (link?.kind !== "story") {
      return context.json(NOT_FOUND, 404);
    }
    await setShowHeadings(ownerId, context.env.DATABASE, { treeId, headings: body.value });
    return context.body(null, 204);
  })
  .delete("/:treeId", async (context) => {
    const wasDeleted = await deleteShareLink(context.get("writer").id, context.env.DATABASE, context.req.param("treeId"));
    return wasDeleted ? context.body(null, 204) : context.json(NOT_FOUND, 404);
  });
