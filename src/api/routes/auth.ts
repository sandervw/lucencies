// /api/auth/*: rate limit, bot check, and sign-up parsing before Better Auth.

import { Hono, type Context } from "hono";
import * as validation from "zod";

import { BOT_CHECK_FAILED, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { createAuth } from "../auth/create-auth";
import { passesTurnstile } from "../auth/turnstile";
import { parseBody } from "../guards/request-body";

const SIGN_UP_PATH = "/api/auth/sign-up/email";
// Each of these is rate limited per IP and bot checked.
const GUARDED_PATHS = new Set([
  SIGN_UP_PATH,
  "/api/auth/sign-in/email",
  "/api/auth/request-password-reset",
  "/api/auth/send-verification-email",
]);

// Only these fields reach Better Auth; plan and Stripe fields are dropped.
const signUpBody = validation.object({
  email: validation.string(),
  password: validation.string(),
  name: validation.string(),
  callbackURL: validation.string().optional(),
});

type AuthContext = Context<AppEnvironment>;

async function isRateLimited(context: AuthContext, path: string): Promise<boolean> {
  const clientIp = context.req.header("cf-connecting-ip") ?? "unknown";
  const outcome = await context.env.AUTH_RATE_LIMITER.limit({ key: `${clientIp}:${path}` });
  return !outcome.success;
}

// The sign-up request with only its known fields, or a reason.
async function parsedSignUp(request: Request): Promise<Request | string> {
  const body = await parseBody(request, signUpBody);
  if (!body.ok) {
    return body.reason;
  }
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, { method: "POST", headers, body: JSON.stringify(body.value) });
}

async function refusal(context: AuthContext, path: string): Promise<Response | undefined> {
  if (!GUARDED_PATHS.has(path)) {
    return undefined;
  }
  if (await isRateLimited(context, path)) {
    return context.json(apiError("rate_limited", "Too many attempts. Try again later."), 429);
  }
  if (!(await passesTurnstile(context.env, context.req.raw))) {
    return context.json(BOT_CHECK_FAILED, 403);
  }
  return undefined;
}

async function handleAuth(context: AuthContext) {
  const path = context.req.path;
  const isPost = context.req.method === "POST";
  const refused = isPost ? await refusal(context, path) : undefined;
  if (refused) {
    return refused;
  }
  const request = isPost && path === SIGN_UP_PATH ? await parsedSignUp(context.req.raw) : context.req.raw;
  if (typeof request === "string") {
    return context.json(apiError("invalid_request", request), 400);
  }
  const auth = createAuth(context.env, context.req.url, (promise) => context.executionCtx.waitUntil(promise));
  return auth.handler(request);
}

/** Routes mounted at /api/auth. */
export const authRoutes = new Hono<AppEnvironment>().on(["GET", "POST"], "/*", handleAuth);
