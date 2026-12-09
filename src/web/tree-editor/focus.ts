// Which Node the editor shows: the address's hash names it.

import { useSyncExternalStore } from "react";

import { focusAddress, focusedNodeAt } from "../../core/site/index";
import { placeOf, rootPlaceOf, type Place, type Tree } from "../../core/trees/index";

/** Put a Node in focus. */
export function showNode(nodeId: string): void {
  window.location.hash = focusAddress(nodeId);
}

function watchHash(notify: () => void): () => void {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

// The ID the address names; empty when it names none.
const useFocusedId = (): string =>
  useSyncExternalStore(
    watchHash,
    () => focusedNodeAt(window.location.hash),
    // A built page names no Node; the browser then reads the hash.
    () => "",
  );

/** The Place the address names; the Root when it names none. */
export const useFocusedPlace = (tree: Tree): Place =>
  placeOf(tree, useFocusedId()) ?? rootPlaceOf(tree);
