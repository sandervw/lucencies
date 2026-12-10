// /api/achievements: a Writer's Achievements page, notices, and Story badges.

import { Hono } from "hono";

import { achievementsPageOf, seenNoticesSchema, storyBadgesOf } from "../../core/achievements/index";
import { answerInvalid, answerNotFound } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import { listStoryCounts, listUnnoticed, loadStanding, markNoticed, storyCountsOf } from "../stores/achievements";

const BODY_BYTE_CAP = 8 * 1024;

/** Routes mounted at /api/achievements. */
export const achievementRoutes = new Hono<AppEnvironment>()
  .use(requireWriter)
  .get("/", async (context) => {
    const writerId = context.get("writer").id;
    const [standing, stories] = await Promise.all([
      loadStanding(writerId, context.env.DATABASE),
      listStoryCounts(writerId, context.env.DATABASE),
    ]);
    return context.json(achievementsPageOf(standing, stories));
  })
  .get("/notices", async (context) => {
    const notices = await listUnnoticed(context.get("writer").id, context.env.DATABASE);
    return context.json({ notices });
  })
  .post("/notices/seen", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, seenNoticesSchema);
    if (!body.ok) {
      return answerInvalid(context, body.reason);
    }
    const noticed = { ids: body.value.ids, now: Date.now() };
    await markNoticed(context.get("writer").id, context.env.DATABASE, noticed);
    return context.body(null, 204);
  })
  .get("/stories/:treeId", async (context) => {
    const story = await storyCountsOf(context.get("writer").id, context.env.DATABASE, context.req.param("treeId"));
    if (story === undefined) {
      return answerNotFound(context);
    }
    return context.json({ badges: storyBadgesOf(story).map(({ id, name }) => ({ id, name })) });
  });
