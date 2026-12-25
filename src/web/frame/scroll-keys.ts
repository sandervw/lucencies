// Scroll keys reach the centre column from anywhere outside the columns.

import { useEffect } from "react";

const SCROLL_KEYS: readonly string[] = ["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp"];

// These use scroll keys themselves, or scroll their own column.
const KEEPS_ITS_KEYS = "main, .sidebar-wide, input, [role='dialog'], [role='alertdialog']";

// The browser then scrolls the focused column, as it does a page.
function focusColumn(event: KeyboardEvent): void {
  const { target } = event;
  if (!SCROLL_KEYS.includes(event.key) || !(target instanceof Element)) return;
  if (target.closest(KEEPS_ITS_KEYS) !== null) return;
  const column = document.querySelector("main");
  if (column === null) return;
  column.tabIndex = -1;
  column.focus({ preventScroll: true });
}

/** Let Page Down and its like scroll the centre column at once. */
export const useScrollKeys = (): void => {
  useEffect(() => {
    document.addEventListener("keydown", focusColumn);
    return () => document.removeEventListener("keydown", focusColumn);
  }, []);
};
