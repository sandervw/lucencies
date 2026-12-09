// How a request becomes a session, and the guard needing one.

import type { Context } from "hono";
import { createMiddleware } from "hono/factory";

import { answerRateLimited, answerUnauthorized } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { createAuth } from "../auth/create-auth";

/** Better Auth for this request, on its own origin. */
export const authOf = (context: Context<AppEnvironment>) =>
  createAuth(context.env, context.req.url, (promise) => context.executionCtx.waitUntil(promise));

const sessionOf = (context: Context<AppEnvironment>) =>
  authOf(context).api.getSession({ headers: context.req.raw.headers });

/** The signed-in Writer's ID, or undefined for a Visitor. */
export async function writerIdOf(context: Context<AppEnvironment>): Promise<string | undefined> {
  const found = await sessionOf(context);
  return found?.user.id;
}

/** Refuse 401 without a session and 429 past the Writer's limit. */
export const requireWriter = createMiddleware<AppEnvironment>(async (context, next) => {
  const found = await sessionOf(context);
  if (!found) {
    return answerUnauthorized(context);
  }
  const outcome = await context.env.WRITER_RATE_LIMITER.limit({ key: found.user.id });
  if (!outcome.success) {
    return answerRateLimited(context);
  }
  context.set("writer", { id: found.user.id, email: found.user.email });
  await next();
});
