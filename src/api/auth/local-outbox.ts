// Mail captured on local hosts without Resend, for tests to read.
// Kept in the local Cache API; deployed hosts never use it.

import * as validation from "zod";

const mailSchema = validation.object({ to: validation.string(), subject: validation.string(), text: validation.string() });

/** One email to a Writer. */
export type OutgoingMail = validation.infer<typeof mailSchema>;

const boxFor = (address: string): Request => new Request(`https://local-outbox.invalid/${encodeURIComponent(address)}`);

/** Mail captured for one address, oldest first. */
export async function capturedMailFor(address: string): Promise<OutgoingMail[]> {
  const kept = await caches.default.match(boxFor(address));
  return kept === undefined ? [] : validation.array(mailSchema).parse(await kept.json());
}

/** Keep one mail where a local test can read it. */
export async function captureMail(mail: OutgoingMail): Promise<void> {
  const kept = [...(await capturedMailFor(mail.to)), mail];
  const box = Response.json(kept, { headers: { "cache-control": "max-age=86400" } });
  await caches.default.put(boxFor(mail.to), box);
}
