// Outgoing mail: Resend when keyed, the local outbox otherwise.

import { isLocalHost } from "../hosts";
import { localOutbox, type OutgoingMail } from "./local-outbox";

const SENDER = "Lucencies <noreply@mail.lucencies.com>";
const RESEND_URL = "https://api.resend.com/emails";

async function sendThroughResend(apiKey: string, mail: OutgoingMail): Promise<void> {
  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from: SENDER, to: [mail.to], subject: mail.subject, text: mail.text }),
  });
  if (!response.ok) {
    // The response body may echo the address; keep only the status.
    throw new Error(`Resend refused "${mail.subject}": ${response.status}`);
  }
}

/** Send account mail through Resend, or capture it on local hosts. */
export async function sendMail(environment: CloudflareBindings, requestUrl: string, mail: OutgoingMail): Promise<void> {
  const apiKey = environment.RESEND_API_KEY;
  if (!apiKey && isLocalHost(requestUrl)) {
    localOutbox.capture(mail);
    return;
  }
  if (!apiKey) {
    throw new Error(`RESEND_API_KEY is not set for ${new URL(requestUrl).hostname}`);
  }
  await sendThroughResend(apiKey, mail);
}
