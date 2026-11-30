// Plans, their Word allowances, and the Tree cap.

/** Every Plan, cheapest first. */
export const PLANS = ["free", "paid"] as const;

/** A Writer's Plan; the only thing allowance checks read. */
export type Plan = (typeof PLANS)[number];

const WORD_ALLOWANCES: Readonly<Record<Plan, number>> = { free: 25_000, paid: 2_000_000 };

/** The most Trees of one kind a Writer may hold. */
export const TREE_CAP = 200;

/** Whether a Writer holding this many Trees may add one. */
export function mayAddTree(treeCount: number): boolean {
  return treeCount < TREE_CAP;
}

/** The most words a Plan stores across all Stories. */
export function wordAllowanceFor(plan: Plan): number {
  return WORD_ALLOWANCES[plan];
}

/** A count of words before and after a change. */
export type WordChange = Readonly<{ before: number; after: number }>;

/** True when a change raises the words stored. */
export function addsWords(change: WordChange): boolean {
  return change.after > change.before;
}

/** Whether a change to the Word total may store. */
export function fitsAllowance(plan: Plan, totals: WordChange): boolean {
  return !addsWords(totals) || totals.after <= wordAllowanceFor(plan);
}

/** A whole number as shown to a Writer, like 25,000. */
export function formatWords(words: number): string {
  return words.toLocaleString("en-US");
}

/** What a Writer reads when words would pass their Word allowance. */
export function allowanceRefusalFor(plan: Plan): string {
  return `The ${plan} plan stores ${formatWords(wordAllowanceFor(plan))} words. Delete some words to add more.`;
}

/** True for the paid Plan. */
export function isPaid(plan: Plan): boolean {
  return plan === "paid";
}

/** Read a stored Plan, rejecting anything but free or paid. */
export function parsePlan(value: unknown): Plan {
  const plan = PLANS.find((known) => known === value);
  if (plan === undefined) {
    throw new Error(`Unknown plan: ${String(value)}`);
  }
  return plan;
}
