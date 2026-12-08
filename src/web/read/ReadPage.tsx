import { useEffect, useState } from "react";

import { ApiError, describeProblem, getSharedPage } from "../api-client/index";
import type { SharedPage } from "../../core/trees/index";

import { ReadLayout } from "./ReadLayout";
import { SharedTemplateView } from "./SharedTemplateView";
import { StoryReader } from "./StoryReader";
import { useShareLinkMarks } from "./use-share-link-marks";
import "./ReadPage.css";

type Loaded =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "gone" }>
  | Readonly<{ status: "failed"; problem: string }>
  | Readonly<{ status: "shown"; page: SharedPage }>;

// A 404 is a dead link; anything else is a failed load.
const loadFailure = (error: unknown): Loaded => {
  const isDeadLink = error instanceof ApiError && error.status === 404;
  return isDeadLink
    ? { status: "gone" }
    : { status: "failed", problem: describeProblem(error, "Couldn't load this page. Try again.") };
};

const DeadLink = () => (
  <main className="container">
    <h1 className="read-title">This link is no longer shared</h1>
    <p>Its Writer unpublished it or stopped sharing it, or it never existed.</p>
    <a className="button" href="/">
      See what Lucencies is
    </a>
  </main>
);

/** A Share link's page: a Story, a Template, or dead. */
export const ReadPage = ({ token }: { readonly token: string }) => {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const marks = useShareLinkMarks(token);
  useEffect(() => {
    getSharedPage(token).then(
      (page) => setLoaded({ status: "shown", page }),
      (error: unknown) => setLoaded(loadFailure(error)),
    );
  }, [token]);
  if (loaded.status === "gone") {
    return (
      <ReadLayout>
        <DeadLink />
      </ReadLayout>
    );
  }
  if (loaded.status === "failed") {
    return (
      <ReadLayout>
        <main className="container">
          <p role="alert">{loaded.problem}</p>
        </main>
      </ReadLayout>
    );
  }
  if (loaded.status === "loading") return <ReadLayout />;
  const { page } = loaded;
  return page.kind === "story" ? (
    <StoryReader token={token} story={page} marks={marks} />
  ) : (
    <SharedTemplateView token={token} template={page} marks={marks} />
  );
};
