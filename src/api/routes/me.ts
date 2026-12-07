// /api/me: Plan, Billing period, words, Pen name; delete the account.

import { Hono } from "hono";

import {
  DELETION_CONFIRMATION_PHRASE,
  confirmsDeletion,
  deletionSchema,
  meResponseFor,
  needsCancellation,
  penNameUpdateSchema,
  type MeResponse,
} from "../../core/accounts/index";
import { UNAUTHORIZED, apiError } from "../api-error";
import type { AppEnvironment } from "../app-environment";
import { createAuth } from "../auth/create-auth";
import { capBodySize, parseBody } from "../guards/request-body";
import { requireWriter } from "../guards/session";
import { wordTotalOf } from "../stores/write-guard";
import { deleteWriter, loadWriterBilling, penNameOf, savePenName } from "../stores/writers";
import { createStripe } from "../stripe-client";

const BODY_BYTE_CAP = 1024;

// Cancel billing that could still charge; false when Stripe refused.
async function cancelBillingOf(writerId: string, environment: CloudflareBindings): Promise<boolean> {
  const account = await loadWriterBilling(writerId, environment.DATABASE);
  if (!account || !needsCancellation(account)) {
    return true;
  }
  const subscriptionId = account.subscriptionId;
  return createStripe(environment)
    .subscriptions.cancel(subscriptionId)
    .then(() => true)
    .catch((error: unknown) => {
      console.error(`Cancelling ${subscriptionId} before deletion failed`, error);
      return false;
    });
}

/** Routes mounted at /api/me. */
export const meRoutes = new Hono<AppEnvironment>()
  .use(requireWriter)
  .get("/", async (context) => {
    const writerId = context.get("writer").id;
    const [account, wordTotal, penName] = await Promise.all([
      loadWriterBilling(writerId, context.env.DATABASE),
      wordTotalOf(writerId, context.env.DATABASE),
      penNameOf(writerId, context.env.DATABASE),
    ]);
    if (!account) {
      return context.json(UNAUTHORIZED, 401);
    }
    const body: MeResponse = meResponseFor(account, { wordTotal, penName });
    return context.json(body);
  })
  .patch("/", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, penNameUpdateSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    await savePenName(context.get("writer").id, context.env.DATABASE, body.value);
    return context.body(null, 204);
  })
  .delete("/", capBodySize(BODY_BYTE_CAP), async (context) => {
    const body = await parseBody(context.req.raw, deletionSchema);
    if (!body.ok) {
      return context.json(apiError("invalid_request", body.reason), 400);
    }
    if (!confirmsDeletion(body.value.confirmation)) {
      const message = `confirmation: type "${DELETION_CONFIRMATION_PHRASE}" to delete.`;
      return context.json(apiError("confirmation_mismatch", message), 400);
    }
    const writerId = context.get("writer").id;
    if (!(await cancelBillingOf(writerId, context.env))) {
      return context.json(apiError("cancel_failed", "Billing could not be cancelled. Nothing was deleted."), 502);
    }
    await deleteWriter(writerId, context.env.DATABASE);
    // Clears the session cookies; the session row went with the Writer.
    const auth = createAuth(context.env, context.req.url, (promise) => context.executionCtx.waitUntil(promise));
    const signedOut = await auth.api.signOut({ headers: context.req.raw.headers, asResponse: true });
    for (const cookie of signedOut.headers.getSetCookie()) {
      context.header("set-cookie", cookie, { append: true });
    }
    return context.body(null, 204);
  });
