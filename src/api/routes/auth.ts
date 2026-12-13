// /api/auth/*: rate limit, bot check, and sign-up parsing before Better Auth.

import { Hono, type Context } from "hono";
import * as validation from "zod";

import { answerInvalid, answerNotFound, answerRateLimited, BOT_CHECK_FAILED } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { passesTurnstile } from "../auth/turnstile";
import { clientAddress } from "../guards/client-address";
import { parseBody } from "../guards/request-body";
import { authOf } from "../guards/session";

const SIGN_UP_PATH = "/api/auth/sign-up/email";
// Rate limited per IP; its button carries no bot-check token.
const SOCIAL_PATH = "/api/auth/sign-in/social";
// Each of these is rate limited per IP and bot checked.
const BOT_CHECKED_PATHS = new Set([
  SIGN_UP_PATH,
  "/api/auth/sign-in/email",
  "/api/auth/request-password-reset",
  "/api/auth/send-verification-email",
]);

// The name is the Pen name; only PATCH /api/me checks and sets it.
const UPDATE_USER_PATH = "/api/auth/update-user";

// Only these fields reach Better Auth; plan and Stripe fields are dropped.
const signUpBody = validation.object({
  email: validation.string(),
  password: validation.string(),
  name: validation.string(),
  callbackURL: validation.string().optional(),
});

type AuthContext = Context<AppEnvironment>;

async function isRateLimited(context: AuthContext, path: string): Promise<boolean> {
  const outcome = await context.env.AUTH_RATE_LIMITER.limit({ key: `${clientAddress(context)}:${path}` });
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
  const isBotChecked = BOT_CHECKED_PATHS.has(path);
  if (!isBotChecked && path !== SOCIAL_PATH) {
    return undefined;
  }
  if (await isRateLimited(context, path)) {
    return answerRateLimited(context);
  }
  if (isBotChecked && !(await passesTurnstile(context.env, context.req.raw))) {
    return context.json(BOT_CHECK_FAILED, 403);
  }
  return undefined;
}

async function handleAuth(context: AuthContext) {
  const path = context.req.path;
  if (path === UPDATE_USER_PATH) {
    return answerNotFound(context);
  }
  const isPost = context.req.method === "POST";
  const refused = isPost ? await refusal(context, path) : undefined;
  if (refused) {
    return refused;
  }
  const request = isPost && path === SIGN_UP_PATH ? await parsedSignUp(context.req.raw) : context.req.raw;
  if (typeof request === "string") {
    return answerInvalid(context, request);
  }
  return authOf(context).handler(request);
}

/** Routes mounted at /api/auth. */
export const authRoutes = new Hono<AppEnvironment>().on(["GET", "POST"], "/*", handleAuth);
