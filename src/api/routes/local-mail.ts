// GET /api/local-mail?to=: mail captured on a local host, for tests.

import { Hono } from "hono";

import { answerInvalid } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { capturedMailFor } from "../auth/local-outbox";
import { isLocalHost } from "../hosts";

/** Routes mounted at /api/local-mail; 404 on any deployed host. */
export const localMailRoutes = new Hono<AppEnvironment>().get("/", async (context) => {
  const hasResend = Boolean(context.env.RESEND_API_KEY);
  if (hasResend || !isLocalHost(context.req.url)) {
    return context.notFound();
  }
  const address = context.req.query("to");
  if (!address) {
    return answerInvalid(context, "to: expected an email address");
  }
  return context.json({ mail: await capturedMailFor(address) });
});
