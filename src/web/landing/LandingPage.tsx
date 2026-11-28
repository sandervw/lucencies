import { useEffect } from "react";

import { useSession } from "../api-client/index";
import { Frame } from "../frame/index";

/** The landing screen; a Writer goes straight to Stories. */
export function LandingPage(): React.ReactElement {
  const session = useSession();
  useEffect(() => {
    if (session.status === "signed-in") window.location.replace("/stories");
  }, [session.status]);
  return (
    <Frame session={session}>
      <main className="page container">
        <h1 className="page-title">Write inside a structure</h1>
        <p className="page-meta">
          Build a reusable Template, start a Story from it, and write each leaf under a hard word limit.
        </p>
      </main>
    </Frame>
  );
}
