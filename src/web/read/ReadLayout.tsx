import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

import { Icon, ThemeToggle } from "../frame/index";
import "./ReadLayout.css";

// Tell each card how far the top bar reaches down it.
function fadeUnderBar(layout: HTMLElement): void {
  const bar = layout.querySelector("nav");
  if (bar === null) throw new Error("The read page has no top bar");
  const edge = bar.getBoundingClientRect().bottom;
  layout.querySelectorAll<HTMLElement>("main").forEach((card) => {
    card.style.setProperty("--under", `${edge - card.getBoundingClientRect().top}px`);
  });
}

interface ReadLayoutProps {
  readonly links?: ReactNode;
  readonly children?: ReactNode;
}

/** The Share link's page: a pinned top bar over one column. */
export const ReadLayout = ({ links, children }: ReadLayoutProps) => {
  const layout = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = layout.current;
    if (element === null) return undefined;
    const fade = () => fadeUnderBar(element);
    // A card that changes size has moved under the bar, or out.
    const sizes = new ResizeObserver(fade);
    sizes.observe(element);
    window.addEventListener("scroll", fade);
    return () => {
      sizes.disconnect();
      window.removeEventListener("scroll", fade);
    };
  }, []);
  return (
    <div className="app-layout read-layout" ref={layout}>
      <nav className="navbar container" aria-label="Shared page">
        <a className="navbar-title" href="/">
          <Icon name="leaf" />
          Lucencies
        </a>
        <div className="navbar-links">
          {links}
          <ThemeToggle />
        </div>
      </nav>
      {children}
    </div>
  );
};
