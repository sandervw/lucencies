// The one JSON error shape every route answers with.

/** The body of every API error response. */
export type ApiErrorBody = Readonly<{ error: Readonly<{ code: string; message: string }> }>;

/** Build an API error body from a code and a readable message. */
export function apiError(code: string, message: string): ApiErrorBody {
  return { error: { code, message } };
}

/** The 401 body for a request without a session. */
export const UNAUTHORIZED = apiError("unauthorized", "Log in to continue.");

/** The 404 body for a missing or foreign object. */
export const NOT_FOUND = apiError("not_found", "Nothing lives at this address.");

/** The 403 body for a failed Turnstile check. */
export const BOT_CHECK_FAILED = apiError("bot_check_failed", "The bot check did not pass. Try again.");

/** The 429 body for a request past a rate limit. */
export const RATE_LIMITED = apiError("rate_limited", "Too many requests. Try again later.");
