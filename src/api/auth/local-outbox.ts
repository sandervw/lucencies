// Mail captured on local hosts without Resend, for tests to read.
// Isolate-wide state on purpose: a dev-only seam, never reached when deployed.

/** One email to a Writer. */
export type OutgoingMail = Readonly<{ to: string; subject: string; text: string }>;

/** Captured mail; lives as long as the local isolate, never deployed. */
class LocalOutbox {
  readonly #mail: OutgoingMail[] = [];

  /** Keep one mail until the local dev server restarts. */
  capture(mail: OutgoingMail): void {
    this.#mail.push(mail);
  }

  /** Mail captured for one address, oldest first. */
  mailFor(address: string): readonly OutgoingMail[] {
    return this.#mail.filter((mail) => mail.to === address);
  }
}

/** The one outbox per isolate; only local hosts write or read it. */
export const localOutbox = new LocalOutbox();
