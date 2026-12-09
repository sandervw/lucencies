// The client's IP address, and the per-IP limit for Share link reads.

import type { Context } from "hono";
import { createMiddleware } from "hono/factory";

import { answerRateLimited } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { isLocalHost } from "../hosts";

/** The header Cloudflare names the client's IP address in. */
export const CLIENT_ADDRESS_HEADER = "cf-connecting-ip";

/** Cloudflare names the client on every deployed request. */
export function clientAddress(context: Context<AppEnvironment>): string {
  const address = context.req.header(CLIENT_ADDRESS_HEADER);
  if (address) {
    return address;
  }
  if (isLocalHost(context.req.url)) {
    return "local";
  }
  throw new Error(`${context.req.path} arrived without ${CLIENT_ADDRESS_HEADER}`);
}

/** Refuse 429 once one address passes the read limit. */
export const limitByAddress = createMiddleware<AppEnvironment>(async (context, next) => {
  const outcome = await context.env.READ_RATE_LIMITER.limit({ key: clientAddress(context) });
  if (!outcome.success) {
    return answerRateLimited(context);
  }
  await next();
});
