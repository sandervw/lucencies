// A Share link's badges and like control, under its title.

import { useState } from "react";

import type { ShareLinkMarks } from "../../core/achievements/index";
import { formatWords } from "../../core/trees/index";
import { describeProblem, likeShareLink, unlikeShareLink } from "../api-client/index";
import { BadgeHexagon, Icon } from "../frame/index";

import type { Marks } from "./use-share-link-marks";
import "./Marks.css";

const likesText = (count: number): string => `${formatWords(count)} ${count === 1 ? "like" : "likes"}`;

interface LikeProps {
  readonly token: string;
  readonly marks: ShareLinkMarks;
  readonly replace: (marks: ShareLinkMarks) => void;
}

// A Visitor logs in to like; the Owner gets no button.
const LikeControl = ({ token, marks, replace }: LikeProps) => {
  const [problem, setProblem] = useState<string>();
  if (marks.reader === "visitor") {
    return (
      <a className="button-plain" href="/login">
        Log in to like
      </a>
    );
  }
  if (marks.reader === "owner") return null;
  const toggle = () => {
    const request = marks.isLiked ? unlikeShareLink : likeShareLink;
    request(token).then(
      (changed) => {
        setProblem(undefined);
        replace(changed);
      },
      (error: unknown) => setProblem(describeProblem(error, "Couldn't change your like. Try again.")),
    );
  };
  return (
    <>
      <button className="button-plain like-button" type="button" aria-pressed={marks.isLiked} onClick={toggle}>
        <Icon name="heart" />
        {marks.isLiked ? "Liked" : "Like"}
      </button>
      {problem === undefined ? null : <p role="alert">{problem}</p>}
    </>
  );
};

// Pictures only: no badge's name, tier, or rule.
const BadgeList = ({ badges }: { readonly badges: readonly string[] }) => (
  <ul className="story-badges flex-child-grow" aria-label="Badges">
    {badges.map((badge) => (
      <li key={badge}>
        <BadgeHexagon picture={{ kind: "open", symbol: badge }} size="small" />
      </li>
    ))}
  </ul>
);

/** Which work a Share link shows: a Story has badges. */
export type MarkedWork = "story" | "template";

interface ShareLinkMarksRowProps {
  readonly token: string;
  readonly marks: Marks;
  readonly work: MarkedWork;
}

/** A published Story's badges, then the like count and control. */
export const ShareLinkMarksRow = ({ token, marks, work }: ShareLinkMarksRowProps) => {
  const loaded = marks.marks;
  // The row keeps its place while the marks load.
  if (loaded === undefined) return <div className="read-marks" />;
  return (
    <div className="read-marks">
      {work === "story" ? <BadgeList badges={loaded.badges} /> : <span className="flex-child-grow" />}
      <span className="page-meta">{likesText(loaded.likeCount)}</span>
      <LikeControl token={token} marks={loaded} replace={marks.replace} />
    </div>
  );
};
