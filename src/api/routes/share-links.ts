// /api/share-links: a Writer's Share links, each scoped to its Owner.

import { Hono } from "hono";

import { PEN_NAME_NEEDED, SHARE_LINK_CAP_REFUSAL, mayAddShareLink } from "../../core/accounts/index";
import { publishedStoryOf, sharingSchema, type Sharing, type Tree } from "../../core/trees/index";
import { NOT_FOUND, apiError, type ApiErrorBody } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { ceilingRefusal, ceilingsOf } from "../guards/ceilings";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import {
  countShareLinks,
  deleteShareLink,
  listShareLinks,
  loadShareLink,
  publishStory,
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

type Sharer = Readonly<{ ownerId: string; database: D1Database }>;

// A refusal when the Writer may not add one more link.
async function capRefusal(sharer: Sharer): Promise<ApiErrorBody | undefined> {
  const { ownerId, database } = sharer;
  const [{ plan }, linkCount] = await Promise.all([
    planAndWordTotalOf(ownerId, database),
    countShareLinks(ownerId, database),
  ]);
  return mayAddShareLink(plan, linkCount) ? undefined : apiError("share_link_cap", SHARE_LINK_CAP_REFUSAL);
}

// The link's token, kept or new, or why sharing may not start.
async function tokenFor(sharer: Sharer, treeId: string): Promise<string | ApiErrorBody> {
  const { ownerId, database } = sharer;
  if ((await penNameOf(ownerId, database)) === null) {
    return apiError("pen_name_needed", PEN_NAME_NEEDED);
  }
  const existing = await loadShareLink(ownerId, database, treeId);
  if (existing !== undefined) {
    return existing.token;
  }
  return (await capRefusal(sharer)) ?? newToken();
}

// Publish the Story under its token; a refusal when it may not.
async function publish(sharer: Sharer, story: Tree, sharing: Sharing & Readonly<{ token: string }>) {
  const { ownerId, database } = sharer;
  const published = publishedStoryOf(story);
  if (!published.ok) {
    return apiError("refused", published.reason);
  }
  const { plan, ceilings } = await ceilingsOf(ownerId, database);
  const publishing = { treeId: story.id, token: sharing.token, published, sharing, ceilings, now: Date.now() };
  return ceilingRefusal(plan, await publishStory(ownerId, database, publishing));
}

/** Routes mounted at /api/share-links. */
export const shareLinkRoutes = new Hono<AppEnvironment>()
  .use(requireWriter)
  .get("/", async (context) => {
    const shareLinks = await listShareLinks(context.get("writer").id, context.env.DATABASE);
    return context.json({ shareLinks });
  })
  .put("/:treeId", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, sharingSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const sharer = { ownerId: context.get("writer").id, database: context.env.DATABASE };
    const treeId = context.req.param("treeId");
    const tree = await loadTree(sharer.ownerId, sharer.database, treeId);
    if (tree === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    const token = await tokenFor(sharer, treeId);
    if (typeof token !== "string") {
      return context.json(token, 409);
    }
    const refusal =
      tree.kind === "story"
        ? await publish(sharer, tree, { ...body.value, token })
        : await shareTemplate(sharer.ownerId, sharer.database, { treeId, token, now: Date.now() });
    if (refusal !== undefined) {
      return context.json(refusal, 422);
    }
    return context.json(await loadShareLink(sharer.ownerId, sharer.database, treeId));
  })
  .patch("/:treeId", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, sharingSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const change = { treeId: context.req.param("treeId"), sharing: body.value };
    const wasSet = await setShowHeadings(context.get("writer").id, context.env.DATABASE, change);
    return wasSet ? context.body(null, 204) : context.json(NOT_FOUND, 404);
  })
  .delete("/:treeId", async (context) => {
    const wasDeleted = await deleteShareLink(context.get("writer").id, context.env.DATABASE, context.req.param("treeId"));
    return wasDeleted ? context.body(null, 204) : context.json(NOT_FOUND, 404);
  });
