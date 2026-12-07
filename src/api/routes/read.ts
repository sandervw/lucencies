// /api/read: what a Share link shows, to anyone holding its token.

import { Hono } from "hono";
import * as validation from "zod";

import { mayAddTree, treeCapRefusalFor } from "../../core/accounts/index";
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
import { storeNewTree } from "../guards/ceilings";
import { limitByAddress } from "../guards/client-address";
import { requireWriter } from "../guards/session";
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

/** Routes mounted at /api/read; none needs a session but copying. */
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
    return refusal === undefined ? context.json(copied.tree, 201) : context.json(refusal, 422);
  });
