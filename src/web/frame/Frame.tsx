import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { hasPenName } from "../../core/accounts/index";
import { NOT_FOUND_MESSAGE, NOT_FOUND_TITLE, type PagePath } from "../../core/site/index";
import { describeProblem, logOut, useSession } from "../api-client/index";
import type { Session } from "../api-client/index";

import { Icon } from "./icons";
import { NoticesProvider, useNoticeMark } from "./Notices";
import { useScrollKeys } from "./scroll-keys";
import { Searchbar } from "./Searchbar";
import { ThemeToggle } from "./ThemeToggle";
import { WriterTreesProvider } from "./WriterTrees";
import "./Frame.css";

// The link an address sits under; a Tree sits under its list.
const sectionOf = (path: string): string => `/${path.split("/")[1] ?? ""}`;

interface NavLinkProps {
  readonly href: PagePath;
  readonly children: string;
  /** Extra classes, like the mark of an unseen achievement. */
  readonly className?: string;
}

// A section's link, marked when its page or list shows.
const NavLink = ({ href, children, className = "" }: NavLinkProps) => (
  <a
    className={`link${className}`}
    href={href}
    aria-current={sectionOf(window.location.pathname) === href ? "page" : undefined}
  >
    {children}
  </a>
);

// Marked while a new achievement's notice waits or shows.
const AchievementsLink = () => (
  <NavLink href="/achievements" className={useNoticeMark() ? " marked" : ""}>
    Achievements
  </NavLink>
);

/** The left sidebar: a Writer's sections, then a screen's own tools. */
export const LeftSidebar = ({ children }: { readonly children?: ReactNode }) => (
  <aside className="sidebar">
    <nav className="sidebar-links container" aria-label="Sections">
      <NavLink href="/stories">Stories</NavLink>
      <NavLink href="/templates">Templates</NavLink>
      <NavLink href="/archive">Archive</NavLink>
      <NavLink href="/account">Account</NavLink>
      <AchievementsLink />
    </nav>
    {children}
  </aside>
);

const WriterLinks = ({ penName }: { readonly penName: string }) => {
  const [problem, setProblem] = useState<string>();
  const leave = () =>
    logOut().then(
      () => window.location.assign("/"),
      (error: unknown) => setProblem(describeProblem(error, "Couldn't log out. Try again.")),
    );
  return (
    <div className="navbar-links">
      {hasPenName(penName) ? <span className="greeting">Welcome, {penName}</span> : null}
      <button className="button" type="button" onClick={leave}>
        Log out
      </button>
      <ThemeToggle />
      {problem === undefined ? null : <span role="alert">{problem}</span>}
    </div>
  );
};

const VisitorLinks = () => (
  <div className="navbar-links">
    <a className="button" href="/login">
      Log in
    </a>
    <a className="button" href="/signup">
      Sign up
    </a>
    <NavLink href="/pricing">Pricing</NavLink>
    <ThemeToggle />
  </div>
);

// Terms and Privacy for Visitors; Writer screens keep their height.
const LegalFooter = () => (
  <footer className="legal-footer display-flex-center gap-medium" aria-label="Legal">
    <a className="button-plain" href="/terms">
      Terms
    </a>
    <a className="button-plain" href="/privacy">
      Privacy
    </a>
  </footer>
);

/** The top bar's link home: the leaf and the site's name. */
export const BrandLink = () => (
  <a className="navbar-title" href="/">
    <Icon name="leaf" />
    Lucencies
  </a>
);

interface FrameProps {
  readonly session: Session;
  readonly children: ReactNode;
}

/** The top bar over a screen, in its signed-in or signed-out state. */
export const Frame = ({ session, children }: FrameProps) => {
  useScrollKeys();
  return (
    <WriterTreesProvider isWriter={session.status === "signed-in"}>
      <div className="app-layout fits-screen">
        <nav className="navbar container" aria-label="Main">
          <BrandLink />
          {session.status === "signed-in" ? <Searchbar /> : null}
          {session.status === "signed-in" ? <WriterLinks penName={session.penName} /> : null}
          {session.status === "visitor" ? <VisitorLinks /> : null}
        </nav>
        <div className="app-content">{children}</div>
        {session.status === "visitor" ? <LegalFooter /> : null}
      </div>
    </WriterTreesProvider>
  );
};

/** The message for an address where nothing lives. */
export const NotFound = () => (
  <main className="page-form container">
    <h1 className="page-title">{NOT_FOUND_TITLE}</h1>
    <p className="page-meta">{NOT_FOUND_MESSAGE}</p>
  </main>
);

/** Shown for any address no screen answers. */
export const NotFoundPage = () => (
  <Frame session={useSession()}>
    <NotFound />
  </Frame>
);

const LoadFailed = () => (
  <main className="page-form container">
    <p className="page-meta" role="alert">
      Couldn&apos;t load. Try again.
    </p>
    <button className="button" type="button" onClick={() => window.location.reload()}>
      Retry
    </button>
  </main>
);

/** A screen for Writers only; a Visitor is sent to log in. */
export const WriterPage = ({ children }: { readonly children: ReactNode }) => {
  const session = useSession();
  useEffect(() => {
    if (session.status === "visitor") window.location.replace("/login");
  }, [session.status]);
  return (
    <Frame session={session}>
      {session.status === "signed-in" ? <NoticesProvider>{children}</NoticesProvider> : null}
      {session.status === "failed" ? <LoadFailed /> : null}
    </Frame>
  );
};
