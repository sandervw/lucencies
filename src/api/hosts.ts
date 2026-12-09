// Which host a request reached decides dev conveniences and secrets.

import { isLocalHostname } from "../core/site/index";

/** True when the request reached a local development host. */
export function isLocalHost(url: string): boolean {
  return isLocalHostname(new URL(url).hostname);
}

/** Production's origin. */
export const PRODUCTION_ORIGIN = "https://lucencies.com";

/** True for production's origin, or a local host running production vars. */
export function isProductionHost(url: string): boolean {
  return new URL(url).origin === PRODUCTION_ORIGIN || isLocalHost(url);
}
