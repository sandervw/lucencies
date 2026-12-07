import { useState } from "react";

import { shareLinkCapFor, type Plan } from "../../core/accounts/index";
import { readPathOf, type ShareLink } from "../../core/trees/index";
import { describeProblem, endShareLink, useShareLinks } from "../api-client/index";

const dateFormat = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });

// How many Share links are used, against the Plan's cap if any.
function usedText(plan: Plan, linkCount: number): string {
  const cap = shareLinkCapFor(plan);
  if (cap !== undefined) {
    return `${linkCount} of ${cap} Share links used.`;
  }
  const counted = linkCount === 1 ? "1 Share link" : `${linkCount} Share links`;
  return `${counted}. On the paid plan every Story and Template can have one.`;
}

// A Story's link dates from its publishing; a Template's from its making.
const kindAndDate = (link: ShareLink): string =>
  link.kind === "story"
    ? `Story, published ${dateFormat.format(link.publishedAt ?? link.createdAt)}`
    : `Template, shared since ${dateFormat.format(link.createdAt)}`;

interface ShareLinkRowProps {
  readonly link: ShareLink;
  readonly onEnd: () => void;
}

const ShareLinkRow = ({ link, onEnd }: ShareLinkRowProps) => (
  <li className="display-flex gap-medium">
    <a className="link flex-child-grow flex-child-center" href={readPathOf(link.token)}>
      {link.name}
    </a>
    <span className="page-meta flex-child-center">{kindAndDate(link)}</span>
    <button className="btn-danger" type="button" onClick={onEnd}>
      {link.kind === "story" ? "Unpublish" : "Stop sharing"}
    </button>
  </li>
);

/** The Writer's Share links, each with the button that ends it. */
export const ShareLinkList = ({ plan }: { readonly plan: Plan }) => {
  const { shareLinks, reload } = useShareLinks();
  const [problem, setProblem] = useState<string>();
  if (shareLinks.status === "loading") {
    return null;
  }
  if (shareLinks.status === "failed") {
    return <p role="alert">Couldn&apos;t load your Share links. Reload to try again.</p>;
  }
  const end = (link: ShareLink) =>
    endShareLink(link.treeId).then(reload, (error: unknown) =>
      setProblem(describeProblem(error, "Couldn't end the Share link. Try again.")),
    );
  return (
    <>
      <h2 className="page-title">Share links</h2>
      <p className="page-meta" data-testid="share-links-used">
        {usedText(plan, shareLinks.links.length)}
      </p>
      {problem === undefined ? null : <p role="alert">{problem}</p>}
      <ul className="list display-flex-column gap-small" aria-label="Share links">
        {shareLinks.links.map((link) => (
          <ShareLinkRow key={link.token} link={link} onEnd={() => end(link)} />
        ))}
      </ul>
    </>
  );
};
