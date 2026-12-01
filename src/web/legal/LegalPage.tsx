import type { ReactNode } from "react";

import { useSession } from "../api-client/index";
import { Frame } from "../frame/index";

/** Who runs Lucencies, and where to write to them. */
export const OPERATOR = "Oddsco";

/** The address for questions about these pages. */
export const CONTACT_EMAIL = "privacy@lucencies.com";

interface LegalPageProps {
  readonly heading: string;
  readonly children: ReactNode;
}

/** A legal page in the frame, open to Visitors and Writers. */
export const LegalPage = ({ heading, children }: LegalPageProps) => (
  <Frame session={useSession()}>
    <main className="page page-scroll">
      <article className="card container page-text">
        <h1 className="page-title">{heading}</h1>
        <p className="page-meta">Last updated: November 30, 2026</p>
        {children}
        <a className="btn" href="/">
          Back home
        </a>
      </article>
    </main>
  </Frame>
);
