import type { NamedBadge } from "../../core/achievements/index";
import { storyBadgePath } from "../../core/site/index";
import { BadgeHexagon } from "../frame/index";

/** A Story's badges on its Root; each opens its award on Achievements. */
export const StoryBadges = ({ badges }: { readonly badges: readonly NamedBadge[] }) => {
  if (badges.length === 0) return null;
  return (
    <ul className="story-badges root-badges" aria-label="This Story's badges">
      {badges.map((badge) => (
        <li key={badge.id}>
          <a href={storyBadgePath(badge.id)} aria-label={badge.name} title={badge.name}>
            <BadgeHexagon picture={{ kind: "open", symbol: badge.id }} size="tiny" />
          </a>
        </li>
      ))}
    </ul>
  );
};
