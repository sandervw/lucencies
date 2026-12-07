import { useEffect, useState } from "react";

import { canUpgradeFrom, formatWords, isPaid, type BillingPeriod, type MeResponse } from "../../core/accounts/index";
import { describeProblem, openBillingPortal, useAccount } from "../api-client/index";
import { LeftSidebar, WriterPage } from "../frame/index";

import { DeleteAccount } from "./DeleteAccount";
import { PenNameField } from "./PenNameField";
import { ShareLinkList } from "./ShareLinkList";

const CHECK_PAUSE_MILLISECONDS = 2000;
const CHECK_CAP = 15;
const SUBSCRIPTION_NOTE = "Your subscription will be cancelled.";

const dateFormat = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });

const cameFromCheckout = (): boolean => new URLSearchParams(window.location.search).get("checkout") === "complete";

const periodText = ({ interval, periodEnd, cancelAtPeriodEnd }: BillingPeriod): string => {
  const end = dateFormat.format(periodEnd);
  return cancelAtPeriodEnd
    ? `Paid plan, ${interval} billing. Paid until ${end}; it will not renew.`
    : `Paid plan, ${interval} billing. Renews on ${end}.`;
};

const planText = (meResponse: MeResponse): string => {
  if (meResponse.billingPeriod !== null) return periodText(meResponse.billingPeriod);
  return isPaid(meResponse.plan) ? "Paid plan." : "Free plan.";
};

const PlanAction = ({ meResponse, onProblem }: { readonly meResponse: MeResponse; readonly onProblem: (text: string) => void }) => {
  if (canUpgradeFrom(meResponse.plan)) {
    return (
      <a className="btn" href="/pricing">
        Upgrade
      </a>
    );
  }
  const manage = () =>
    openBillingPortal().catch((error: unknown) => onProblem(describeProblem(error, "Couldn't open billing. Try again.")));
  return (
    <button className="btn" type="button" onClick={manage}>
      Manage billing
    </button>
  );
};

interface AccountFactsProps {
  readonly meResponse: MeResponse;
  /** Called after the Pen name is saved. */
  readonly onSaved: () => void;
}

const AccountFacts = ({ meResponse, onSaved }: AccountFactsProps) => {
  const [problem, setProblem] = useState<string>();
  const [isDeleting, setDeleting] = useState(false);
  return (
    <>
      <p className="page-meta" data-testid="plan">
        {planText(meResponse)}
      </p>
      <p className="page-meta" data-testid="words">
        {formatWords(meResponse.wordTotal)} of {formatWords(meResponse.wordAllowance)} words stored, across all Stories and the
        Archive.
      </p>
      <PenNameField penName={meResponse.penName} onSaved={onSaved} />
      {meResponse.penName === null ? null : <ShareLinkList plan={meResponse.plan} />}
      {problem === undefined ? null : <p role="alert">{problem}</p>}
      <div className="display-flex gap-medium">
        <PlanAction meResponse={meResponse} onProblem={setProblem} />
        <button className="btn-danger" type="button" onClick={() => setDeleting(true)}>
          Delete account
        </button>
      </div>
      {isDeleting ? (
        <DeleteAccount
          subscriptionNote={isPaid(meResponse.plan) ? SUBSCRIPTION_NOTE : undefined}
          onCancel={() => setDeleting(false)}
        />
      ) : null}
    </>
  );
};

const AccountBody = () => {
  const { account, reload } = useAccount();
  const [checkCount, setCheckCount] = useState(0);
  // The webhook can land after the Writer returns from checkout.
  const isAwaitingUpgrade =
    cameFromCheckout() && account.status === "ready" && !isPaid(account.meResponse.plan) && checkCount < CHECK_CAP;

  useEffect(() => {
    if (!isAwaitingUpgrade) return undefined;
    const timer = window.setTimeout(() => {
      setCheckCount((count) => count + 1);
      reload();
    }, CHECK_PAUSE_MILLISECONDS);
    return () => window.clearTimeout(timer);
  }, [isAwaitingUpgrade, checkCount, reload]);

  return (
    <>
      <LeftSidebar />
      <main className="page container">
        <h1 className="page-title">Account</h1>
        {account.status === "failed" ? <p role="alert">Couldn&apos;t load your account. Reload to try again.</p> : null}
        {isAwaitingUpgrade ? <p role="status">Finishing your upgrade…</p> : null}
        {account.status === "ready" && !isAwaitingUpgrade ? <AccountFacts meResponse={account.meResponse} onSaved={reload} /> : null}
      </main>
      {/* Empty, so the page sits where a list does. */}
      <div className="sidebar-wide" />
    </>
  );
};

/** The Account page: Plan, words, Pen name, Share links, billing, deletion. */
export const AccountPage = () => (
  <WriterPage>
    <AccountBody />
  </WriterPage>
);
