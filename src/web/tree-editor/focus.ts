// Which Node the editor shows: the address's hash names it.

import { useSyncExternalStore } from "react";

/** The address that puts a Node in focus. */
export const focusAddress = (nodeId: string): string => `#${nodeId}`;

/** Put a Node in focus. */
export function showNode(nodeId: string): void {
  window.location.hash = nodeId;
}

function watchHash(notify: () => void): () => void {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

/** The ID the address names; empty when it names none. */
export const useFocusedId = (): string =>
  useSyncExternalStore(
    watchHash,
    () => window.location.hash.slice(1),
    // A built page names no Node; the browser then reads the hash.
    () => "",
  );
