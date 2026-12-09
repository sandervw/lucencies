// Signing in: the password, the bot check, and a Writer's landing.

/** The fewest characters a password may have. */
export const PASSWORD_MINIMUM_LENGTH = 8;

/** The header a bot-checked request carries its Turnstile token in. */
export const BOT_CHECK_HEADER = "x-turnstile-token";

const LOCAL_HOSTNAMES: ReadonlySet<string> = new Set(["localhost", "127.0.0.1"]);

/** True for a local development host, by its hostname. */
export const isLocalHostname = (hostname: string): boolean => LOCAL_HOSTNAMES.has(hostname);

/** The address a signed-in Writer lands on. */
export const WRITER_HOME_PATH = "/stories";
