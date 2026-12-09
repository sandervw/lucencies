import { useState } from "react";

import { PAID_SHARE_LINKS, shareLinksUsedFor, type Plan } from "../../core/accounts/index";
import { shareLinkPagePath } from "../../core/site/index";
import type { ShareLink } from "../../core/trees/index";
import { describeProblem, endShareLink, useShareLinks } from "../api-client/index";
import { dateOf } from "../frame/index";
import "./ShareLinkList.css";

// A Plan with no cap counts its Share links without one.
function uncappedText(linkCount: number): string {
  const counted = linkCount === 1 ? "1 Share link" : `${linkCount} Share links`;
  return `${counted}. ${PAID_SHARE_LINKS}`;
}

// A Story's link dates from its publishing; a Template's from its making.
const kindAndDate = (link: ShareLink): string =>
  link.kind === "story"
    ? `Story, published ${dateOf(link.publishedAt)}`
    : `Template, shared since ${dateOf(link.createdAt)}`;

interface ShareLinkRowProps {
  readonly link: ShareLink;
  readonly onEnd: () => void;
}

const ShareLinkRow = ({ link, onEnd }: ShareLinkRowProps) => (
  <li className="display-flex gap-medium">
    <a className="link flex-child-grow share-link-centred" href={shareLinkPagePath(link.token)}>
      {link.name}
    </a>
    <span className="page-meta share-link-centred">{kindAndDate(link)}</span>
    <button className="button-danger" type="button" onClick={onEnd}>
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
        {shareLinksUsedFor(plan, shareLinks.links.length) ?? uncappedText(shareLinks.links.length)}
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
