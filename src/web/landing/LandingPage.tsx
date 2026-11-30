import { useEffect } from "react";
import type { ReactNode } from "react";

import { useSession } from "../api-client/index";
import { Frame } from "../frame/index";

/** The landing screen around the Sample; a Writer goes straight to Stories. */
export function LandingPage({ sample }: { readonly sample: ReactNode }): React.ReactElement {
  const session = useSession();
  useEffect(() => {
    if (session.status === "signed-in") window.location.replace("/stories");
  }, [session.status]);
  return (
    <Frame session={session}>
      <main className="page container page-scroll">
        <div className="page-text">
          <h1 className="page-title">Lucencies - a writing tool</h1>
          <p>
            <strong>Grow Templates</strong> in a tree-like structure: a root, branches, <em>leaves</em>
          </p>
          <p>
            Drag and drop a template to <strong>Start Writing</strong>
          </p>
          <p>
            <strong>Compose &amp; Edit</strong> directly within the tool
          </p>
        </div>
        {sample}
        <div className="page-text">
          <h2 className="page-title">Features</h2>
          <ol>
            <li>Reusable outline templates</li>
            <li>Tree-based organization</li>
            <li>Wordcount limits and tracking</li>
            <li>File downloads</li>
          </ol>
          <h2 className="page-title">To Begin</h2>
          <p>Sign in or create an account.</p>
          <div className="display-flex gap-medium">
            <a className="btn" href="/signup">
              Sign up
            </a>
            <a className="btn" href="/login">
              Log in
            </a>
            <a className="btn" href="/pricing">
              Pricing
            </a>
          </div>
          <p>Good luck.</p>
        </div>
      </main>
    </Frame>
  );
}
