// Stripe on Workers: fetch for HTTP, SubtleCrypto for webhook signatures.

import { Stripe } from "stripe";

/** A Stripe client for one request, on the fetch HTTP client. */
export function createStripe(environment: CloudflareBindings): Stripe {
  if (!environment.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  return new Stripe(environment.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
}

/** The verified event; undefined on a bad signature, throws on config errors. */
export async function verifiedStripeEvent(
  environment: CloudflareBindings,
  rawBody: string,
  signature: string,
): Promise<Stripe.Event | undefined> {
  if (!environment.STRIPE_WEBHOOK_SECRET) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  }
  try {
    return await createStripe(environment).webhooks.constructEventAsync(
      rawBody,
      signature,
      environment.STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch (error) {
    if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
      return undefined;
    }
    throw error;
  }
}

/** The Subscription metadata keys naming its Writer and its site. */
export const SUBSCRIPTION_METADATA_KEYS = { writerId: "userId", origin: "origin" } as const;

/** Metadata tying a new Subscription to its Writer and site. */
export function subscriptionMetadataFor(writerId: string, origin: string): Stripe.MetadataParam {
  return { [SUBSCRIPTION_METADATA_KEYS.writerId]: writerId, [SUBSCRIPTION_METADATA_KEYS.origin]: origin };
}

/** The Writer and site a Subscription's metadata names, if any. */
export function subscriptionTagOf(
  subscription: Stripe.Subscription,
): Readonly<{ writerId: string | undefined; origin: string | undefined }> {
  const { metadata } = subscription;
  return { writerId: metadata[SUBSCRIPTION_METADATA_KEYS.writerId], origin: metadata[SUBSCRIPTION_METADATA_KEYS.origin] };
}
