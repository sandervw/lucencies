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
      <main className="page page-scroll">
        <div className="card container">
          <div className="page-text">
            <h1 className="page-title">Lucencies</h1>
            <p>Create outline Templates; give your Stories structure.</p>
            <p>Try it out in the sample below.</p>
          </div>
          {sample}
          <div className="page-text">
            <h2 className="page-title">Features</h2>
            <ol>
              <li>Drag-and-drop reusable Templates</li>
              <li>Tree-based Story structure</li>
              <li>Wordcount limits and tracking</li>
              <li>File downloads</li>
            </ol>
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
        </div>
      </main>
    </Frame>
  );
}
