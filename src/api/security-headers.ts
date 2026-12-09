// Headers that stop other sites framing, sniffing, or injecting into pages.

import type { MiddlewareHandler } from "hono";
import { createMiddleware } from "hono/factory";
import { NONCE, secureHeaders } from "hono/secure-headers";

import type { AppEnvironment } from "./app-environment";
import { isLocalHost } from "./hosts";

const TURNSTILE = "https://challenges.cloudflare.com";
// The theme script inline in index.html; change both together.
const THEME_SCRIPT = "'sha256-8PSpSUIUEyLOMlVbNW5dVicaZmKA9ozcZHxZv1QsD58='";

const contentSecurityPolicy = {
  defaultSrc: ["'self'"],
  // Cloudflare stamps this nonce on the bot-detection and analytics scripts it injects.
  scriptSrc: ["'self'", NONCE, THEME_SCRIPT, TURNSTILE, "https://static.cloudflareinsights.com"],
  connectSrc: ["'self'", "https://cloudflareinsights.com"],
  frameSrc: [TURNSTILE],
  styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", "data:"],
  objectSrc: ["'none'"],
  baseUri: ["'none'"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
};

// The zone sets HSTS; sign-in needs the Origin that no-referrer would hide.
const everywhere = {
  strictTransportSecurity: false,
  referrerPolicy: "strict-origin-when-cross-origin",
  xFrameOptions: "DENY",
  permissionsPolicy: { camera: false, microphone: false, geolocation: false },
} as const;

const deployed = secureHeaders({ ...everywhere, contentSecurityPolicy });
// Vite's dev server injects inline scripts no hash can name.
const local = secureHeaders(everywhere);

/** Security headers on every response; no content policy on local hosts. */
export const securityHeaders: MiddlewareHandler<AppEnvironment> = async (context, next) => {
  const addHeaders = isLocalHost(context.req.url) ? local : deployed;
  await addHeaders(context, async () => {
    await next();
    // Asset responses arrive with immutable headers; copy them first.
    context.res = new Response(context.res.body, context.res);
  });
};

/** Marks every answer, refusals included, as never cached. */
export const neverCached = createMiddleware<AppEnvironment>(async (context, next) => {
  await next();
  context.header("Cache-Control", "no-store");
});
