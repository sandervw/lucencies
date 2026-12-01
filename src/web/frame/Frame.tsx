import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { describeProblem, logOut, useSession } from "../api-client/index";
import type { Session } from "../api-client/index";

import { Icon } from "./icons";
import { Searchbar } from "./Searchbar";
import { ThemeToggle } from "./ThemeToggle";

const WriterLinks = ({ name }: { readonly name: string }) => {
  const [problem, setProblem] = useState<string>();
  const leave = () =>
    logOut().then(
      () => window.location.assign("/"),
      (error: unknown) => setProblem(describeProblem(error, "Couldn't log out. Try again.")),
    );
  return (
    <div className="display-flex-center gap-medium">
      <a className="link" href="/stories">
        Stories
      </a>
      <a className="link" href="/templates">
        Templates
      </a>
      <a className="link" href="/account">
        Account
      </a>
      <span>Welcome, {name}</span>
      <button className="btn" type="button" onClick={leave}>
        Log out
      </button>
      <ThemeToggle />
      {problem === undefined ? null : <span role="alert">{problem}</span>}
    </div>
  );
};

const VisitorLinks = () => (
  <div className="display-flex-center gap-medium">
    <a className="btn" href="/login">
      Log in
    </a>
    <a className="btn" href="/signup">
      Sign up
    </a>
    <a className="link" href="/pricing">
      Pricing
    </a>
    <ThemeToggle />
  </div>
);

// Terms and Privacy for Visitors; Writer screens keep their height.
const LegalFooter = () => (
  <footer className="display-flex-center gap-medium padding-small" aria-label="Legal">
    <a className="btn-plain" href="/terms">
      Terms
    </a>
    <a className="btn-plain" href="/privacy">
      Privacy
    </a>
  </footer>
);

interface FrameProps {
  readonly session: Session;
  readonly children: ReactNode;
}

/** The top bar over a screen, in its signed-in or signed-out state. */
export const Frame = ({ session, children }: FrameProps) => (
  <div className="app-layout">
    <nav className="navbar container" aria-label="Main">
      <a className="navbar-title" href="/">
        <Icon name="leaf" />
        Lucencies
      </a>
      {session.status === "signed-in" ? <Searchbar /> : null}
      {session.status === "signed-in" ? <WriterLinks name={session.name} /> : null}
      {session.status === "visitor" ? <VisitorLinks /> : null}
    </nav>
    <div className="app-content">{children}</div>
    {session.status === "visitor" ? <LegalFooter /> : null}
  </div>
);

/** The message for an address where nothing lives. */
export const NotFound = () => (
  <main className="page container">
    <h1 className="page-title">Page not found</h1>
    <p className="page-meta">Nothing lives at this address.</p>
  </main>
);

/** Shown for any address no screen answers. */
export const NotFoundPage = () => (
  <Frame session={useSession()}>
    <NotFound />
  </Frame>
);

const LoadFailed = () => (
  <main className="page container">
    <p className="page-meta" role="alert">
      Couldn&apos;t load. Try again.
    </p>
    <button className="btn" type="button" onClick={() => window.location.reload()}>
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
      {session.status === "signed-in" ? children : null}
      {session.status === "failed" ? <LoadFailed /> : null}
    </Frame>
  );
};
