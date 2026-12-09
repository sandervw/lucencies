// The Achievements page: every category, its awards, and hidden slots.

import { TIER_NAMES, formatCount, type AchievementsPage as Page, type Award } from "../../core/achievements/index";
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

// An award's name, shown or hidden.
const AwardName = ({ name }: { readonly name: string }) => <h3 className="label">{name}</h3>;

// One achievement: badge, name, what earns it, tier, and date.
const AwardItem = ({ award }: { readonly award: Award }) => (
  <li className={award.earnedAt === null ? "award" : "award award-won"}>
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
    </ul>
  </section>
);

const earnedText = (earnedCount: number): string =>
  earnedCount === 0 ? "None earned yet." : `${formatCount(earnedCount)} earned.`;

const Achievements = () => {
  const { loaded } = useLoaded(loadPage, pageFailure);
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
