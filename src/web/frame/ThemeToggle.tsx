import { useEffect, useState } from "react";

import { Icon } from "./icons";

type Theme = "dark" | "light";

// index.html remembers the theme each time it changes.
const shownTheme = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

/** Switches between the dark and light themes, and remembers it. */
export const ThemeToggle = () => {
  const [theme, setTheme] = useState<Theme>(shownTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const other: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button className="icon" type="button" aria-label={`Switch to the ${other} theme`} onClick={() => setTheme(other)}>
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
  );
};
