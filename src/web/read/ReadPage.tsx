import { useCallback } from "react";

import { describeProblem, getSharedPage, isGone, useLoaded } from "../api-client/index";
import { ENDED_LINK_TITLE } from "../../core/site/index";
import type { SharedPage } from "../../core/trees/index";

import { ReadLayout } from "./ReadLayout";
import { ReadTitle } from "./ReadTitle";
import { SharedTemplateView } from "./SharedTemplateView";
import { StoryReader } from "./StoryReader";
import { useShareLinkMarks } from "./use-share-link-marks";

type Shown = Readonly<{ status: "shown"; page: SharedPage }>;
type Failure = Readonly<{ status: "gone" }> | Readonly<{ status: "failed"; problem: string }>;

// A 404 is a dead link; anything else is a failed load.
const loadFailure = (error: unknown): Failure =>
  isGone(error)
    ? { status: "gone" }
    : { status: "failed", problem: describeProblem(error, "Couldn't load this page. Try again.") };

const DeadLink = () => (
  <main className="container">
    <ReadTitle>{ENDED_LINK_TITLE}</ReadTitle>
    <p>Its Writer unpublished it or stopped sharing it, or it never existed.</p>
    <a className="button" href="/">
      See what Lucencies is
    </a>
  </main>
);

/** A Share link's page: a Story, a Template, or dead. */
export const ReadPage = ({ token }: { readonly token: string }) => {
  const load = useCallback(
    async (): Promise<Shown> => ({ status: "shown", page: await getSharedPage(token) }),
    [token],
  );
  const { loaded } = useLoaded(load, loadFailure);
  const marks = useShareLinkMarks(token);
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
