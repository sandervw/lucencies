// Better Auth on D1, built fresh for each request.

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";

import { PASSWORD_MINIMUM_LENGTH, STARTING_PLAN } from "../../core/accounts/index";
import * as schema from "../../db/schema";
import { CLIENT_ADDRESS_HEADER } from "../guards/client-address";
import { isLocalHost } from "../hosts";
import { googleKeysFor, guardGoogleLink } from "./google";
import { sendMail } from "./mail";

// Signs local-only sessions when no BETTER_AUTH_SECRET is set.
const LOCAL_ONLY_SECRET = "lucencies-local-development-secret-not-for-deploys";

function authSecretFor(environment: CloudflareBindings, requestUrl: string): string {
  if (environment.BETTER_AUTH_SECRET) {
    return environment.BETTER_AUTH_SECRET;
  }
  if (isLocalHost(requestUrl)) {
    return LOCAL_ONLY_SECRET;
  }
  throw new Error(`BETTER_AUTH_SECRET is not set for ${new URL(requestUrl).hostname}`);
}

/** Build Better Auth for one request, on its own origin. */
export function createAuth(
  environment: CloudflareBindings,
  requestUrl: string,
  waitUntil: (promise: Promise<unknown>) => void,
) {
  const origin = new URL(requestUrl).origin;
  const send = (address: string, subject: string, text: string) =>
    sendMail(environment, requestUrl, { to: address, subject, text });
  const google = googleKeysFor(environment);
  return betterAuth({
    appName: "Lucencies",
    baseURL: origin,
    basePath: "/api/auth",
    secret: authSecretFor(environment, requestUrl),
    trustedOrigins: [origin],
    database: drizzleAdapter(drizzle(environment.DATABASE, { schema }), {
      provider: "sqlite",
      schema,
      transaction: false,
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MINIMUM_LENGTH,
      // Only a verified Writer gets a session.
      requireEmailVerification: true,
      // No session at sign-up keeps duplicate sign-ups indistinguishable.
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await send(user.email, "Reset your Lucencies password", `Set a new password: ${url}`);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await send(user.email, "Verify your Lucencies email", `Verify your email: ${url}`);
      },
    },
    socialProviders: google === undefined ? {} : { google: { ...google, prompt: "select_account" } },
    // Google links only when Google and the account both verified the email.
    account: { accountLinking: { enabled: true, trustedProviders: [] } },
    databaseHooks: {
      // Every Writer starts with a blank Pen name.
      user: { create: { before: async (newUser) => ({ data: { ...newUser, name: "" } }) } },
      account: { create: { before: (account, endpoint) => guardGoogleLink(account, endpoint, send) } },
    },
    user: {
      additionalFields: {
        plan: { type: "string", input: false, required: false, defaultValue: STARTING_PLAN },
        stripeCustomerId: { type: "string", input: false, required: false },
        stripeSubscriptionId: { type: "string", input: false, required: false },
        subscriptionStatus: { type: "string", input: false, required: false },
        billingInterval: { type: "string", input: false, required: false },
        currentPeriodEnd: { type: "number", input: false, required: false },
        cancelAtPeriodEnd: { type: "boolean", input: false, required: false, defaultValue: false },
      },
    },
    // The AUTH_RATE_LIMITER binding limits per IP instead.
    rateLimit: { enabled: false },
    advanced: {
      useSecureCookies: true,
      defaultCookieAttributes: { httpOnly: true, secure: true, sameSite: "lax" },
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
      backgroundTasks: { handler: waitUntil },
    },
  });
}
