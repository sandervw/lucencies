import { useEffect, useState } from "react";

import { Icon } from "./icons";

type Theme = "dark" | "light";

const STORAGE_KEY = "theme";

const storedTheme = (): Theme => (window.localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark");

/** Switches between the dark and light themes, and remembers it. */
export const ThemeToggle = () => {
  const [theme, setTheme] = useState<Theme>(storedTheme);
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);
  const other: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button className="icon" type="button" aria-label={`Switch to the ${other} theme`} onClick={() => setTheme(other)}>
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
  );
};
