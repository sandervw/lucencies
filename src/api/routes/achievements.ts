// /api/achievements: a Writer's Achievements page, notices, and Story badges.

import { Hono } from "hono";

import { achievementsPageOf, seenNoticesSchema, storyBadgesOf } from "../../core/achievements/index";
import { NOT_FOUND, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { momentOf } from "../earning";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import { listUnnoticed, loadStanding, markNoticed, storyCountsOf } from "../stores/achievements";

const BODY_BYTE_CAP = 8 * 1024;

/** Routes mounted at /api/achievements. */
export const achievementRoutes = new Hono<AppEnvironment>()
  .use(requireWriter)
  .get("/", async (context) => {
    const { local } = momentOf(context);
    const standing = await loadStanding(context.get("writer").id, context.env.DATABASE, local);
    return context.json(achievementsPageOf(standing));
  })
  .get("/notices", async (context) => {
    const { local } = momentOf(context);
    const notices = await listUnnoticed(context.get("writer").id, context.env.DATABASE, local);
    return context.json({ notices });
  })
  .post("/notices/seen", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, seenNoticesSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    const noticed = { ids: body.value.ids, now: Date.now() };
    await markNoticed(context.get("writer").id, context.env.DATABASE, noticed);
    return context.body(null, 204);
  })
  .get("/stories/:treeId", async (context) => {
    const story = await storyCountsOf(context.get("writer").id, context.env.DATABASE, context.req.param("treeId"));
    if (story === undefined) {
      return context.json(NOT_FOUND, 404);
    }
    return context.json({ badges: storyBadgesOf(story).map(({ id, name }) => ({ id, name })) });
  });
