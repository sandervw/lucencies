// The guard for routes that need a signed-in Writer.

import { createMiddleware } from "hono/factory";

import { RATE_LIMITED, UNAUTHORIZED } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { createAuth } from "../auth/create-auth";

/** Refuse 401 without a session and 429 past the Writer's limit. */
export const requireWriter = createMiddleware<AppEnvironment>(async (context, next) => {
  const auth = createAuth(context.env, context.req.url, (promise) => context.executionCtx.waitUntil(promise));
  const found = await auth.api.getSession({ headers: context.req.raw.headers });
  if (!found) {
    return context.json(UNAUTHORIZED, 401);
  }
  const outcome = await context.env.WRITER_RATE_LIMITER.limit({ key: found.user.id });
  if (!outcome.success) {
    return context.json(RATE_LIMITED, 429);
  }
  context.set("writer", { id: found.user.id, email: found.user.email });
  await next();
});
