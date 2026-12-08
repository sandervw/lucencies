// The Achievements page: every category, its awards, and hidden slots.

import { useEffect, useState } from "react";

import { TIER_NAMES, type AchievementsPage as Page, type Award } from "../../core/achievements/index";
import { describeProblem, getAchievementsPage } from "../api-client/index";
import { BadgeHexagon, DarkHexagon, LeftSidebar, WriterPage, dateOf } from "../frame/index";
import "./AchievementsPage.css";

type Category = Page["categories"][number];

type Loaded =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "failed"; problem: string }>
  | Readonly<{ status: "ready"; page: Page }>;

// Rare and Legendary take the accent colour.
const tierClassOf = (award: Award): string => `tier-${award.tier}`;

// One achievement: badge, name, what earns it, tier, and date.
const AwardItem = ({ award }: { readonly award: Award }) => (
  <li className={award.earnedAt === null ? "award" : "award award-won"}>
    <BadgeHexagon picture={award.picture} size="normal" />
    <div>
      <h3>{award.name}</h3>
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
      <h3>???</h3>
      <p>Hidden achievement</p>
    </div>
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
    <ul className="awards" aria-label={`${category.name} achievements`}>
      {category.awards.map((award) => (
        <AwardItem key={award.id} award={award} />
      ))}
      {Array.from({ length: category.darkSlots }, (_, slot) => (
        <DarkSlot key={slot} />
      ))}
    </ul>
  </section>
);

const earnedText = (earnedCount: number): string =>
  earnedCount === 0 ? "None earned yet." : `${earnedCount.toLocaleString("en-US")} earned.`;

const Achievements = () => {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  useEffect(() => {
    getAchievementsPage().then(
      (page) => setLoaded({ status: "ready", page }),
      (error: unknown) =>
        setLoaded({ status: "failed", problem: describeProblem(error, "Couldn't load your achievements. Reload the page.") }),
    );
  }, []);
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
