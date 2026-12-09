// The one fetch wrapper: JSON in, JSON out, API errors thrown.

import * as validation from "zod";

import { BOT_CHECK_HEADER } from "../../core/accounts/index";
import { WRITING_BEAT_HEADER, type WritingBeat } from "../../core/achievements/index";

const errorDetail = validation.object({ code: validation.string(), message: validation.string() });
// Our routes nest the detail; Better Auth sends it bare.
const errorBody = validation.union([validation.object({ error: errorDetail }).transform((body) => body.error), errorDetail]);

/** A refused API call, carrying the server's error code. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Options for one API call; the token goes to bot-checked routes. */
export interface RequestOptions {
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly body?: unknown;
  readonly turnstileToken?: string;
  /** Writing time and Typed words riding on a Story's save. */
  readonly writingBeat?: WritingBeat;
}

const headersFor = (options: RequestOptions): HeadersInit => ({
  ...(options.body === undefined ? {} : { "content-type": "application/json" }),
  ...(options.turnstileToken === undefined ? {} : { [BOT_CHECK_HEADER]: options.turnstileToken }),
  ...(options.writingBeat === undefined ? {} : { [WRITING_BEAT_HEADER]: JSON.stringify(options.writingBeat) }),
});

/** Call the API and parse its JSON answer; a refusal throws ApiError. */
export async function apiRequest<Parsed>(
  path: string,
  parse: (body: unknown) => Parsed,
  options: RequestOptions = {},
): Promise<Parsed> {
  const response = await fetch(path, {
    method: options.method ?? "GET",
    headers: headersFor(options),
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: "same-origin",
  });
  const text = await response.text();
  const body: unknown = text === "" ? null : JSON.parse(text);
  if (!response.ok) {
    const parsed = errorBody.safeParse(body);
    const detail = parsed.success ? parsed.data : { code: "http_error", message: response.statusText };
    throw new ApiError(response.status, detail.code, detail.message);
  }
  return parse(body);
}

/** True for a refusal that means the thing asked for is gone. */
export const isGone = (error: unknown): boolean => error instanceof ApiError && error.status === 404;

/** For calls whose answer carries nothing to read. */
export const ignoreBody = (): undefined => undefined;

/** One message for a failed call; fallback covers unknown failures. */
export function describeProblem(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) {
    console.error(error);
    return fallback;
  }
  return error.code === "http_error" ? fallback : error.message;
}
