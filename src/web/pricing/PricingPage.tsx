import { useState } from "react";
import type { ReactNode } from "react";

import {
  PAID_PRICE_DOLLARS,
  canUpgradeFrom,
  formatWords,
  shareLinkCapFor,
  wordAllowanceFor,
  type BillingInterval,
} from "../../core/accounts/index";
import { PRICING_PROMISE } from "../../core/site/index";
import { describeProblem, startCheckout, useAccount, useSession } from "../api-client/index";
import { Frame, LeftSidebar } from "../frame/index";

const INTERVAL_LABELS: Readonly<Record<BillingInterval, string>> = {
  monthly: `Monthly, $${PAID_PRICE_DOLLARS.monthly}`,
  yearly: `Yearly, $${PAID_PRICE_DOLLARS.yearly}`,
};

const SignUpLink = () => (
  <a className="button" href="/signup">
    Sign up
  </a>
);

// The checkout buttons, or a note for a paid Writer.
const WriterUpgrade = () => {
  const { account } = useAccount();
  const [problem, setProblem] = useState<string>();
  if (account.status !== "ready") return null;
  if (!canUpgradeFrom(account.meResponse.plan)) {
    return (
      <a className="link" href="/account">
        This is your plan. Manage it on your Account page.
      </a>
    );
  }
  const choose = (interval: BillingInterval) =>
    startCheckout(interval).catch((error: unknown) => setProblem(describeProblem(error, "Couldn't open checkout. Try again.")));
  return (
    <>
      <button className="button" type="button" onClick={() => choose("monthly")}>
        {INTERVAL_LABELS.monthly}
      </button>
      <button className="button" type="button" onClick={() => choose("yearly")}>
        {INTERVAL_LABELS.yearly}
      </button>
      {problem === undefined ? null : <p role="alert">{problem}</p>}
    </>
  );
};

interface PlanCardProps {
  readonly title: string;
  readonly price: string;
  readonly words: number;
  /** What the Plan says about Share links. */
  readonly sharing: string;
  readonly children: ReactNode;
}

const PlanCard = ({ title, price, words, sharing, children }: PlanCardProps) => (
  <section className="card container flex-child-grow" aria-label={`${title} plan`}>
    <h2 className="page-title">{title}</h2>
    <p>{price}</p>
    <ul className="list">
      <li>{formatWords(words)} words across all your Stories</li>
      <li>{sharing}</li>
      <li>Export and import: free</li>
    </ul>
    {children}
  </section>
);

/** Pricing: the free and paid Plans, and the way to upgrade. */
export const PricingPage = () => {
  const session = useSession();
  const isWriter = session.status === "signed-in";
  const isVisitor = session.status === "visitor";
  return (
    <Frame session={session}>
      {isWriter ? <LeftSidebar /> : null}
      <main className={isWriter ? "page container" : "page-reading container"}>
        <h1 className="page-title">Pricing</h1>
        <p className="page-meta">{PRICING_PROMISE}</p>
        <div className="display-flex gap-small">
          <PlanCard
            title="Free"
            price="$0"
            words={wordAllowanceFor("free")}
            sharing={`${shareLinkCapFor("free")} Share links, for Stories you publish and Templates you share`}
          >
            {isVisitor ? <SignUpLink /> : null}
          </PlanCard>
          <PlanCard
            title="Paid"
            price={`$${PAID_PRICE_DOLLARS.monthly} a month or $${PAID_PRICE_DOLLARS.yearly} a year`}
            words={wordAllowanceFor("paid")}
            sharing="A Share link for every Story and Template"
          >
            {isVisitor ? <SignUpLink /> : null}
            {isWriter ? <WriterUpgrade /> : null}
          </PlanCard>
        </div>
        <p className="page-meta">
          Cancel anytime and keep the paid plan to the end of the period. Export and import stay free on every plan.
        </p>
      </main>
      {/* Empty, so a Writer's page sits where a list does. */}
      {isWriter ? <div className="sidebar-wide" /> : null}
    </Frame>
  );
};
