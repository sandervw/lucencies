// The client's IP address, and the per-IP limit for Share link reads.

import type { Context } from "hono";
import { createMiddleware } from "hono/factory";

import { RATE_LIMITED } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { isLocalHost } from "../hosts";

/** Cloudflare names the client on every deployed request. */
export function clientAddress(context: Context<AppEnvironment>): string {
  const address = context.req.header("cf-connecting-ip");
  if (address) {
    return address;
  }
  if (isLocalHost(context.req.url)) {
    return "local";
  }
  throw new Error(`${context.req.path} arrived without cf-connecting-ip`);
}

/** Refuse 429 once one address passes the read limit. */
export const limitByAddress = createMiddleware<AppEnvironment>(async (context, next) => {
  const outcome = await context.env.READ_RATE_LIMITER.limit({ key: clientAddress(context) });
  if (!outcome.success) {
    // A refusal under /read/ is never cached either.
    return context.json(RATE_LIMITED, 429, { "Cache-Control": "no-store" });
  }
  await next();
});
