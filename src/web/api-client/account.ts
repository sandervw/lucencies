// GET /api/me, the Pen name, Stripe's billing pages, and account deletion.

import * as validation from "zod";

import { meResponseSchema, type BillingInterval, type MeResponse } from "../../core/accounts/index";

import { apiRequest, ignoreBody } from "./request";
import { useLoaded, type Loaded } from "./use-loaded";

const urlBody = validation.object({ url: validation.string() });
const parseUrl = (body: unknown): string => urlBody.parse(body).url;

type Ready = Readonly<{ status: "ready"; meResponse: MeResponse }>;
type Failed = Readonly<{ status: "failed" }>;

/** A Writer's Plan and words: loading, failed, or ready. */
export type Account = Loaded<Ready, Failed>;

/** The signed-in Writer's Plan, Billing period, and words. */
export function getMe(): Promise<MeResponse> {
  return apiRequest("/api/me", (body) => meResponseSchema.parse(body));
}

const loadAccount = async (): Promise<Ready> => ({ status: "ready", meResponse: await getMe() });

const accountFailure = (error: unknown): Failed => {
  console.error("Couldn't load the account", error);
  return { status: "failed" };
};

/** The signed-in Writer's Account, and reload() to fetch it again. */
export const useAccount = (): Readonly<{ account: Account; reload: () => void }> => {
  const { loaded, reload } = useLoaded(loadAccount, accountFailure);
  return { account: loaded, reload };
};

/** Set the signed-in Writer's Pen name. */
export async function savePenName(penName: string): Promise<void> {
  await apiRequest("/api/me", ignoreBody, { method: "PATCH", body: { penName } });
}

/** Send the browser to Stripe Checkout for this Interval. */
export async function startCheckout(interval: BillingInterval): Promise<void> {
  const url = await apiRequest("/api/billing/checkout", parseUrl, { method: "POST", body: { interval } });
  window.location.assign(url);
}

/** Send the browser to the Stripe billing portal. */
export async function openBillingPortal(): Promise<void> {
  const url = await apiRequest("/api/billing/portal", parseUrl, { method: "POST" });
  window.location.assign(url);
}

/** Delete the signed-in account; the server cancels billing first. */
export async function deleteAccount(confirmation: string): Promise<void> {
  await apiRequest("/api/me", ignoreBody, { method: "DELETE", body: { confirmation } });
}
