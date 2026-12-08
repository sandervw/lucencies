import type { ReactNode } from "react";

import { useSession } from "../api-client/index";
import { Frame } from "../frame/index";
import "./LandingPage.css";

/** What the landing screen says above the Sample's Root. */
export const LandingIntro = () => (
  <div className="page-text">
    <h1 className="page-title">Lucencies</h1>
    <p>Create outline Templates; give your Stories structure.</p>
    <p>Try it out in the sample below.</p>
  </div>
);

/** What the landing screen says below the Sample's children. */
export const LandingOutro = () => (
  <div className="page-text">
    <h2 className="page-title">Features</h2>
    <ol>
      <li>Drag-and-drop reusable Templates</li>
      <li>Tree-based Story structure</li>
      <li>Wordcount limits and tracking</li>
      <li>File downloads</li>
    </ol>
    <div className="display-flex gap-medium">
      <a className="button" href="/signup">
        Sign up
      </a>
      <a className="button" href="/login">
        Log in
      </a>
      <a className="button" href="/pricing">
        Pricing
      </a>
    </div>
    <p>Good luck.</p>
  </div>
);

/** The landing screen around the Sample; the Worker sends Writers to Stories. */
export function LandingPage({ sample }: { readonly sample: ReactNode }): React.ReactElement {
  return (
    <Frame session={useSession()}>
      <main className="page-reading">{sample}</main>
    </Frame>
  );
}
