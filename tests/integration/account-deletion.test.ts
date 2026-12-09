import { env as environment } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { DELETION_CONFIRMATION_PHRASE } from "../../src/core/accounts/index";
import { PASSWORD, freshIp, send, signIn } from "./auth-requests";
import { freshId, makePaid, planOf, resetStripe, testWriter, type TestWriter } from "./billing-requests";
import { fakeStripe } from "./stripe-stub";
import { makeTree } from "./tree-requests";

beforeEach(resetStripe);

async function ownedRowCount(writerId: string): Promise<number> {
  const row = await environment.DATABASE.prepare(
    `select (select count(*) from user where id = ?1) + (select count(*) from trees where owner_id = ?1)
      + (select count(*) from nodes where owner_id = ?1) + (select count(*) from session where user_id = ?1) as total`,
  )
    .bind(writerId)
    .first<{ total: number }>();
  return row?.total ?? -1;
}

const deleteAccount = (writer: TestWriter, confirmation: string) =>
  send("DELETE", "/api/me", writer.cookie, { confirmation });

describe("DELETE /api/me", () => {
  it("refuses a wrong phrase and keeps everything", async () => {
    const writer = await testWriter("phrase");

    const response = await deleteAccount(writer, "delete it");

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "confirmation_mismatch" } });
    expect(await ownedRowCount(writer.id)).toBeGreaterThan(0);
  });

  it("deletes a free Writer and everything owned, and signs out (UC-51)", async () => {
    const writer = await testWriter("deletefree");
    await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Gone" });

    const response = await deleteAccount(writer, `  ${DELETION_CONFIRMATION_PHRASE} `);

    expect(response.status).toBe(204);
    expect(await ownedRowCount(writer.id)).toBe(0);
    const cleared = response.headers.getSetCookie().find((header) => header.includes("session_token="));
    expect(cleared).toMatch(/Max-Age=0/i);
    expect((await signIn(writer.email, PASSWORD, freshIp())).status).toBe(401);
  });

  it("cancels a paid Writer's Subscription before deleting (UC-52)", async () => {
    const writer = await testWriter("deletepaid");
    const subscriptionId = freshId("sub");
    await makePaid(writer, subscriptionId);

    const response = await deleteAccount(writer, DELETION_CONFIRMATION_PHRASE);

    expect(response.status).toBe(204);
    expect(fakeStripe.subscriptions.get(subscriptionId)?.status).toBe("canceled");
    expect(await ownedRowCount(writer.id)).toBe(0);
  });

  it("deletes nothing when cancelling billing fails", async () => {
    const writer = await testWriter("cancelfail");
    await makePaid(writer, freshId("sub"));
    await makeTree(writer.cookie, { from: "blank", kind: "story", name: "Kept" });
    fakeStripe.failCancel = true;
    const rowsBefore = await ownedRowCount(writer.id);

    const response = await deleteAccount(writer, DELETION_CONFIRMATION_PHRASE);

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: { code: "cancel_failed" } });
    expect(await ownedRowCount(writer.id)).toBe(rowsBefore);
    expect(await planOf(writer.id)).toEqual({ plan: "paid", subscription_status: "active" });
  });
});
