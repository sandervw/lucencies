import type { NamedBadge } from "../../core/achievements/index";
import { BadgeHexagon } from "../frame/index";

/** A Story's badges on its Root, each with its name. */
export const StoryBadges = ({ badges }: { readonly badges: readonly NamedBadge[] }) => {
  if (badges.length === 0) return null;
  return (
    <ul className="story-badges list" aria-label="This Story's badges">
      {badges.map((badge) => (
        <li key={badge.id}>
          <BadgeHexagon picture={{ kind: "open", symbol: badge.id }} size="small" />
          <span className="page-meta">{badge.name}</span>
        </li>
      ))}
    </ul>
  );
};
