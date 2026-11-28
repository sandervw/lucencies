// Guards for routes that need a signed-in Writer.

import { createMiddleware } from "hono/factory";

import { RATE_LIMITED, UNAUTHORIZED } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { createAuth } from "../auth/create-auth";

/** Refuse with 401 unless a session exists; sets the Writer. */
export const requireSession = createMiddleware<AppEnvironment>(async (context, next) => {
  const auth = createAuth(context.env, context.req.url, (promise) => context.executionCtx.waitUntil(promise));
  const found = await auth.api.getSession({ headers: context.req.raw.headers });
  if (!found) {
    return context.json(UNAUTHORIZED, 401);
  }
  context.set("writer", { id: found.user.id, email: found.user.email });
  await next();
});

/** Refuse with 429 when the Writer passes the Trees limiter. */
export const limitTreeRequests = createMiddleware<AppEnvironment>(async (context, next) => {
  const outcome = await context.env.TREES_RATE_LIMITER.limit({ key: context.get("writer").id });
  if (!outcome.success) {
    return context.json(RATE_LIMITED, 429);
  }
  await next();
});
