import { Hono } from "hono";

import { NOT_FOUND, apiError } from "./api-error";
import type { AppEnvironment } from "./app-environment";
import { createAuth } from "./auth/create-auth";
import { googleKeysFor } from "./auth/google";
import { isProductionHost } from "./hosts";
import { limitByAddress } from "./guards/client-address";
import { servePage, serveSharedPage, sitemap } from "./pages";
import { achievementRoutes } from "./routes/achievements";
import { authRoutes } from "./routes/auth";
import { billingRoutes } from "./routes/billing";
import { localMailRoutes } from "./routes/local-mail";
import { meRoutes } from "./routes/me";
import { readRoutes } from "./routes/read";
import { shareLinkRoutes } from "./routes/share-links";
import { stripeWebhookRoutes } from "./routes/stripe-webhooks";
import { treeRoutes } from "./routes/trees";
import { securityHeaders } from "./security-headers";
import { findLiveLink } from "./stores/shared-pages";

const app = new Hono<AppEnvironment>();

app.notFound((context) => context.json(NOT_FOUND, 404));

app.onError((error, context) => {
  console.error(`${context.req.method} ${context.req.path} failed`, error);
  return context.json(apiError("server_error", "Something went wrong. Try again."), 500);
});

app.use(securityHeaders);

// Old production versions on Version URLs must not reach production data.
app.use(async (context, next) => {
  const isProduction = context.env.APP_ENVIRONMENT === "production";
  if (isProduction && !isProductionHost(context.req.url)) {
    return context.notFound();
  }
  await next();
});

// Reading D1 proves the binding on every deploy and Preview.
app.get("/api/health", async (context) => {
  await context.env.DATABASE.prepare("select 1").run();
  return context.json({ status: "ok" });
});

// The sign-in screens show "Continue with Google" only when this is true.
app.get("/api/sign-in-options", (context) => context.json({ google: googleKeysFor(context.env) !== undefined }));

// A Writer skips the landing page before it ever paints.
app.get("/", async (context) => {
  const auth = createAuth(context.env, context.req.url, (promise) => context.executionCtx.waitUntil(promise));
  const found = await auth.api.getSession({ headers: context.req.raw.headers });
  return found ? context.redirect("/stories") : servePage(context.env.ASSETS, context.req.raw);
});

// A Share link's page; a dead token answers 404 up front.
app.get("/read/:token", limitByAddress, async (context) => {
  const link = await findLiveLink(context.req.param("token"), context.env.DATABASE);
  return serveSharedPage(context.env.ASSETS, context.req.raw, link === undefined ? "dead" : "live");
});

app.get("/sitemap.xml", (context) => sitemap(new URL(context.req.url).origin));

app.route("/api/auth", authRoutes);
app.route("/api/local-mail", localMailRoutes);
app.route("/api/me", meRoutes);
app.route("/api/trees", treeRoutes);
app.route("/api/share-links", shareLinkRoutes);
app.route("/api/read", readRoutes);
app.route("/api/achievements", achievementRoutes);
app.route("/api/billing", billingRoutes);
app.route("/api/webhooks/stripe", stripeWebhookRoutes);

// Any other address is a page, a public file, or Not Found.
app.get("*", (context) => (context.req.path.startsWith("/api/") ? context.notFound() : servePage(context.env.ASSETS, context.req.raw)));

/** The Worker entry; tests call its request(). */
export default app;
