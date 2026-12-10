// The Achievements page: every category, its awards, and hidden slots.

import { useEffect } from "react";

import {
  TIER_NAMES,
  formatCount,
  type AchievementsPage as Page,
  type Award,
  type ShownStoryBadge,
} from "../../core/achievements/index";
import { focusedNodeAt } from "../../core/site/index";
import { TREE_KIND_NAMES } from "../../core/trees/index";
import { describeProblem, getAchievementsPage, useLoaded } from "../api-client/index";
import { BadgeHexagon, DarkHexagon, LeftSidebar, WriterPage, dateOf } from "../frame/index";
import "./AchievementsPage.css";

type Category = Page["categories"][number];

type Ready = Readonly<{ status: "ready"; page: Page }>;
type Failed = Readonly<{ status: "failed"; problem: string }>;

const loadPage = async (): Promise<Ready> => ({ status: "ready", page: await getAchievementsPage() });

const pageFailure = (error: unknown): Failed => ({
  status: "failed",
  problem: describeProblem(error, "Couldn't load your achievements. Reload the page."),
});

// Rare and Legendary take the accent colour.
const tierClassOf = (award: Award): string => `tier-${award.tier}`;

// An earned award keeps its colour.
const awardClassOf = (isWon: boolean): string => (isWon ? "award award-won" : "award");

// An award's name, shown or hidden.
const AwardName = ({ name }: { readonly name: string }) => <h3 className="label">{name}</h3>;

// One achievement: badge, name, what earns it, tier, and date.
const AwardItem = ({ award }: { readonly award: Award }) => (
  <li className={awardClassOf(award.earnedAt !== null)}>
    <BadgeHexagon picture={award.picture} size="normal" />
    <div>
      <AwardName name={award.name} />
      <p>{award.earnedBy}</p>
      <p className="page-meta">
        <span className={tierClassOf(award)}>{TIER_NAMES[award.tier]}</span>
        {award.earnedAt === null ? null : ` · Earned ${dateOf(award.earnedAt)}`}
      </p>
    </div>
  </li>
);

// A hidden achievement not yet earned: no name, tier, or rule.
const DarkSlot = () => (
  <li className="award">
    <DarkHexagon />
    <div>
      <AwardName name="???" />
      <p>Hidden achievement</p>
    </div>
  </li>
);

const storiesText = (count: number): string => `${formatCount(count)} ${count === 1 ? TREE_KIND_NAMES.story.one : TREE_KIND_NAMES.story.many}`;

// A Story badge: what earns it, and how many Stories hold it.
const StoryBadgeItem = ({ award }: { readonly award: ShownStoryBadge }) => (
  <li id={award.id} className={awardClassOf(award.storiesHolding > 0)}>
    <BadgeHexagon picture={{ kind: "open", symbol: award.id }} size="normal" />
    <div>
      <AwardName name={award.name} />
      <p>{award.earnedBy}</p>
      {award.storiesHolding === 0 ? null : <p className="page-meta">{storiesText(award.storiesHolding)}</p>}
    </div>
  </li>
);

// An inked line, like a card's edge, before the Story badges.
const INK_LINE =
  "M6 5.6C120 3.8 260 4.4 400 4.2S700 3.4 860 4 980 4.4 994 4.6Q1000 6 994 7.6C870 8.4 720 8 560 8.3S240 8.8 120 8.2 20 8 6 8Q0 6.8 6 5.6Z";

const InkLine = () => (
  <li className="ink-line" aria-hidden="true">
    <svg viewBox="0 0 1000 12" preserveAspectRatio="none">
      <path d={INK_LINE} />
    </svg>
  </li>
);

// One category's card: its total, its note, and its awards.
const CategoryCard = ({ category }: { readonly category: Category }) => (
  <section className="card container" aria-label={category.name}>
    <div className="card-header">
      <h2 className="page-title flex-child-grow">{category.name}</h2>
      <span className="page-meta">{category.total}</span>
    </div>
    {category.note === null ? null : <p className="page-meta">{category.note}</p>}
    <ul className="awards list" aria-label={`${category.name} achievements`}>
      {category.awards.map((award) => (
        <AwardItem key={award.id} award={award} />
      ))}
      {Array.from({ length: category.darkSlots }, (_, slot) => (
        <DarkSlot key={slot} />
      ))}
      {category.storyBadges.length === 0 ? null : <InkLine />}
      {category.storyBadges.map((award) => (
        <StoryBadgeItem key={award.id} award={award} />
      ))}
    </ul>
  </section>
);

const earnedText = (earnedCount: number): string =>
  earnedCount === 0 ? "None earned yet." : `${formatCount(earnedCount)} earned.`;

const Achievements = () => {
  const { loaded } = useLoaded(loadPage, pageFailure);
  // A Story badge on a Root links here, to its own award.
  useEffect(() => {
    if (loaded.status === "ready") document.getElementById(focusedNodeAt(window.location.hash))?.scrollIntoView({ block: "center" });
  }, [loaded.status]);
  return (
    <main className="page gap-small">
      <section className="card container">
        <h1 className="page-title">Achievements</h1>
        {loaded.status === "ready" ? <p className="page-meta">{earnedText(loaded.page.earnedCount)}</p> : null}
        {loaded.status === "failed" ? <p role="alert">{loaded.problem}</p> : null}
      </section>
      {loaded.status === "ready"
        ? loaded.page.categories.map((category) => <CategoryCard key={category.category} category={category} />)
        : null}
    </main>
  );
};

/** A Writer's achievements, earned and still to earn. */
export const AchievementsPage = () => (
  <WriterPage>
    <LeftSidebar />
    <Achievements />
  </WriterPage>
);
