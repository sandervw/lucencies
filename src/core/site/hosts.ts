// Which hosts are a developer's own machine.

const LOCAL_HOSTNAMES: ReadonlySet<string> = new Set(["localhost", "127.0.0.1"]);

/** True for a local development host, by its hostname. */
export const isLocalHostname = (hostname: string): boolean => LOCAL_HOSTNAMES.has(hostname);
