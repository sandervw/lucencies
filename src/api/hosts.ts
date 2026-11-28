// Which host a request reached decides dev conveniences and secrets.

// Local hosts serve `vite dev`; deployed requests never carry them.
const localHosts = new Set(["localhost", "127.0.0.1"]);

/** True when the request reached a local development host. */
export function isLocalHost(url: string): boolean {
  return localHosts.has(new URL(url).hostname);
}

/** Production's origin; launch moves it to lucencies.com. */
export const PRODUCTION_ORIGIN = "https://lucencies.sam-vanwilligen.workers.dev";

/** True for production's origin, or a local host running production vars. */
export function isProductionHost(url: string): boolean {
  return new URL(url).origin === PRODUCTION_ORIGIN || isLocalHost(url);
}
