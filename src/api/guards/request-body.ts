// Guards that cap a request body's size and parse it once.

import { bodyLimit } from "hono/body-limit";
import type * as validation from "zod";

import { apiError } from "../api-error";

/** A parsed value, or the reason naming the bad field. */
export type Parsed<Value> = Readonly<{ ok: true; value: Value }> | Readonly<{ ok: false; reason: string }>;

/** Describe zod issues as "field: problem", joined. */
export function describeIssues(error: validation.ZodError): string {
  return error.issues.map((issue) => `${issue.path.map(String).join(".") || "body"}: ${issue.message}`).join("; ");
}

/** Refuse with 413 once the body passes maxBytes, before parsing. */
export function capBodySize(maxBytes: number) {
  return bodyLimit({
    maxSize: maxBytes,
    onError: (context) => context.json(apiError("too_large", `body: larger than ${maxBytes} bytes`), 413),
  });
}

/** Parse a JSON body with a schema; the reason names what failed. */
export async function parseBody<Value>(request: Request, schema: validation.ZodType<Value>): Promise<Parsed<Value>> {
  return parseText(await request.text(), schema);
}

/** Parse JSON text with a schema; the reason names what failed. */
export function parseText<Value>(text: string, schema: validation.ZodType<Value>): Parsed<Value> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    return { ok: false, reason: "body: invalid JSON" };
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, reason: describeIssues(parsed.error) };
}
