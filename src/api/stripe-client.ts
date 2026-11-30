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
