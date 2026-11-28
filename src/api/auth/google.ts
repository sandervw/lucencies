// Google sign-in: its keys, and the guard on linking a password account.

import type { GenericEndpointContext } from "better-auth";

/** The Google OAuth client this deploy signs in with. */
export type GoogleKeys = Readonly<{ clientId: string; clientSecret: string }>;

/** Google's keys, or undefined when Google sign-in is off. */
export function googleKeysFor(environment: CloudflareBindings): GoogleKeys | undefined {
  const clientId = environment.GOOGLE_CLIENT_ID ?? "";
  const clientSecret = environment.GOOGLE_CLIENT_SECRET ?? "";
  // Previews use email and password only.
  const isPreview = environment.APP_ENVIRONMENT === "preview";
  if (isPreview || clientId === "" || clientSecret === "") {
    return undefined;
  }
  return { clientId, clientSecret };
}

type SendMail = (address: string, subject: string, text: string) => Promise<void>;

/** Before Google links to a password account: revoke sessions, log, email. */
export async function guardGoogleLink(
  account: Readonly<{ providerId: string; userId: string }>,
  endpoint: GenericEndpointContext | null,
  send: SendMail,
): Promise<void> {
  if (account.providerId !== "google" || endpoint === null) {
    return;
  }
  const adapter = endpoint.context.internalAdapter;
  const existing = await adapter.findAccounts(account.userId);
  const hasPassword = existing.some((row) => row.providerId === "credential");
  if (!hasPassword) {
    return;
  }
  const user = await adapter.findUserById(account.userId);
  if (user === null) {
    throw new Error(`No user ${account.userId} to link Google to`);
  }
  // Runs before this sign-in's session exists, so only older ones end.
  await adapter.deleteUserSessions(account.userId);
  console.warn(`Google linked to password account ${account.userId}; other sessions revoked`);
  await send(
    user.email,
    "Google sign-in added to your Lucencies account",
    "Google sign-in is now linked to your account, and other sessions were signed out. If this was not you, reset your password.",
  );
}
