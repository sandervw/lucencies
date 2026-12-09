// The one JSON error shape every route answers with.

import type { Context } from "hono";

import { NOT_FOUND_MESSAGE } from "../core/site/index";

/** The body of every API error response. */
export type ApiErrorBody = Readonly<{ error: Readonly<{ code: string; message: string }> }>;

/** Build an API error body from a code and a readable message. */
export function apiError(code: string, message: string): ApiErrorBody {
  return { error: { code, message } };
}

/** The 401 body for a request without a session. */
export const UNAUTHORIZED = apiError("unauthorized", "Log in to continue.");

/** The 404 body for a missing or foreign object. */
export const NOT_FOUND = apiError("not_found", NOT_FOUND_MESSAGE);

/** The 403 body for a failed Turnstile check. */
export const BOT_CHECK_FAILED = apiError("bot_check_failed", "The bot check did not pass. Try again.");

/** The 429 body for a request past a rate limit. */
export const RATE_LIMITED = apiError("rate_limited", "Too many tries. Try again later.");

/** The refusal body for a core Refusal's reason. */
export const refusalOf = (reason: string): ApiErrorBody => apiError("refused", reason);

/** Answer 400, naming the bad field. */
export const answerInvalid = (context: Context, reason: string): Response =>
  context.json(apiError("invalid_request", reason), 400);

/** Answer 422 with a refusal body. */
export const answerRefusal = (context: Context, refusal: ApiErrorBody): Response => context.json(refusal, 422);

/** Answer 409 at the Tree cap. */
export const answerCapped = (context: Context, capped: ApiErrorBody): Response => context.json(capped, 409);

/** Answer 404 for a missing or foreign object. */
export const answerNotFound = (context: Context): Response => context.json(NOT_FOUND, 404);

/** Answer 401 for a request without a session. */
export const answerUnauthorized = (context: Context): Response => context.json(UNAUTHORIZED, 401);

/** Answer 429 past a rate limit. */
export const answerRateLimited = (context: Context): Response => context.json(RATE_LIMITED, 429);
