import { beforeEach, describe, expect, it } from "vitest";

import { CHECKOUT_RETURN_QUERY, PRICE_LOOKUP_KEYS, wordAllowanceFor } from "../../src/core/accounts/index";
import { ORIGIN, send } from "./auth-requests";
import { PERIOD_END_SECONDS, fakeSubscription, freshId, makePaid, meOf, planOf, resetStripe, testWriter } from "./billing-requests";
import {
  CHECKOUT_URL,
  PORTAL_URL,
  deliverEvent,
  fakeStripe,
  subscriptionEvent,
  type FakeSubscription,
} from "./stripe-stub";

beforeEach(resetStripe);

function storedSubscription(writerId: string, status: string): FakeSubscription {
  const subscription = fakeSubscription(freshId("sub"), writerId, status);
  fakeStripe.subscriptions.set(subscription.id, subscription);
  return subscription;
}

describe("POST /api/webhooks/stripe", () => {
  it("rejects a bad signature and changes nothing", async () => {
    const writer = await testWriter("badsig");
    const subscription = storedSubscription(writer.id, "active");

    const response = await deliverEvent(
      subscriptionEvent(freshId("evt"), "customer.subscription.created", subscription),
      "whsec_wrong",
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_signature" } });
    expect(await planOf(writer.id)).toEqual({ plan: "free", subscription_status: null });
  });

  it("applies a twice-delivered event once", async () => {
    const writer = await testWriter("twice");
    const subscription = storedSubscription(writer.id, "active");
    const event = subscriptionEvent(freshId("evt"), "customer.subscription.created", subscription);

    expect((await deliverEvent(event)).status).toBe(200);
    subscription.status = "canceled";
    const second = await deliverEvent(event);

    expect(await second.json()).toEqual({ received: true, duplicate: true });
    expect(await planOf(writer.id)).toEqual({ plan: "paid", subscription_status: "active" });
  });

  it("sets the Plan and Billing period from fresh state, whatever the event says", async () => {
    const writer = await testWriter("fresh");
    const subscription = storedSubscription(writer.id, "active");
    const staleEvent = subscriptionEvent(freshId("evt"), "customer.subscription.updated", {
      ...subscription,
      status: "incomplete",
    });

    await deliverEvent(staleEvent);

    expect(await meOf(writer)).toEqual({
      plan: "paid",
      billingPeriod: { interval: "monthly", periodEnd: PERIOD_END_SECONDS * 1000, cancelAtPeriodEnd: false },
      wordTotal: 0,
      wordAllowance: wordAllowanceFor("paid"),
      penName: null,
    });
  });

  it("shows a Subscription set to end at the period's end (UC-50)", async () => {
    const writer = await testWriter("cancelend");
    const subscription = { ...storedSubscription(writer.id, "active"), cancel_at_period_end: true };
    fakeStripe.subscriptions.set(subscription.id, subscription);

    await deliverEvent(subscriptionEvent(freshId("evt"), "customer.subscription.updated", subscription));

    expect(await meOf(writer)).toMatchObject({
      plan: "paid",
      billingPeriod: { periodEnd: PERIOD_END_SECONDS * 1000, cancelAtPeriodEnd: true },
    });
  });

  it("leaves another environment's Subscription alone", async () => {
    const subscription = storedSubscription(freshId("elsewhere"), "active");
    subscription.metadata = { ...subscription.metadata, origin: "https://other.example" };

    const response = await deliverEvent(subscriptionEvent(freshId("evt"), "customer.subscription.created", subscription));

    expect(response.status).toBe(200);
    expect(fakeStripe.subscriptions.get(subscription.id)?.status).toBe("active");
  });
});

describe("POST /api/billing/checkout", () => {
  it("opens a Managed Payments Checkout for a free Writer (UC-48, UC-49)", async () => {
    const writer = await testWriter("checkout");

    const response = await send("POST", "/api/billing/checkout", writer.cookie, { interval: "yearly" });

    expect(await response.json()).toEqual({ url: CHECKOUT_URL });
    const form = fakeStripe.checkoutForms[0];
    expect(form?.get("managed_payments[enabled]")).toBe("true");
    expect(form?.get("line_items[0][price]")).toBe(`price_${PRICE_LOOKUP_KEYS.yearly}`);
    expect(form?.get("subscription_data[metadata][userId]")).toBe(writer.id);
    expect(form?.get("subscription_data[metadata][origin]")).toBe(ORIGIN);
    expect(form?.get("success_url")).toBe(`${ORIGIN}/account?${CHECKOUT_RETURN_QUERY}`);
    expect(form?.get("cancel_url")).toBe(`${ORIGIN}/pricing`);
  });

  it("refuses a paid Writer", async () => {
    const writer = await testWriter("paidcheckout");
    await makePaid(writer, freshId("sub"));

    const response = await send("POST", "/api/billing/checkout", writer.cookie, { interval: "monthly" });

    expect(response.status).toBe(409);
    expect(fakeStripe.checkoutForms).toHaveLength(0);
  });
});

describe("POST /api/billing/portal", () => {
  it("opens the portal for a customer, and refuses without one", async () => {
    const paid = await testWriter("portal");
    await makePaid(paid, freshId("sub"));
    const free = await testWriter("noportal");

    const opened = await send("POST", "/api/billing/portal", paid.cookie);
    const refused = await send("POST", "/api/billing/portal", free.cookie);

    expect(await opened.json()).toEqual({ url: PORTAL_URL });
    expect(refused.status).toBe(409);
  });
});
