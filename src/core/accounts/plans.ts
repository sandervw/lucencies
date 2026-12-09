// Plans, their Word allowances, both caps, and the Storage ceiling.

/** Every Plan, cheapest first. */
export const PLANS = ["free", "paid"] as const;

/** A Writer's Plan; the only thing allowance checks read. */
export type Plan = (typeof PLANS)[number];

/** The Plan a new Writer starts on. */
export const STARTING_PLAN: Plan = "free";

const WORD_ALLOWANCES: Readonly<Record<Plan, number>> = { free: 25_000, paid: 2_000_000 };

/** The most Trees of one kind a Writer may hold. */
export const TREE_CAP = 200;

/** Whether a Writer holding this many Trees may add one. */
export function mayAddTree(treeCount: number): boolean {
  return treeCount < TREE_CAP;
}

/** What a Writer reads at the Tree cap, naming the kind. */
export function treeCapRefusalFor(kindName: string): string {
  return `You can keep ${TREE_CAP} ${kindName}. Delete one to add another.`;
}

const FREE_SHARE_LINK_CAP = 3;

/** A Plan's Share link cap; undefined when it has none. */
export function shareLinkCapFor(plan: Plan): number | undefined {
  return isPaid(plan) ? undefined : FREE_SHARE_LINK_CAP;
}

/** Whether a Writer holding this many Share links may add one. */
export function mayAddShareLink(plan: Plan, shareLinkCount: number): boolean {
  const cap = shareLinkCapFor(plan);
  if (cap === undefined) {
    return true;
  }
  return shareLinkCount < cap;
}

/** The Share links used, of the cap; undefined with no cap. */
export function shareLinksUsedFor(plan: Plan, shareLinkCount: number): string | undefined {
  const cap = shareLinkCapFor(plan);
  return cap === undefined ? undefined : `${shareLinkCount} of ${cap} Share links used.`;
}

/** What the paid Plan gives in place of a Share link cap. */
export const PAID_SHARE_LINKS = "On the paid plan every Story and Template can have one.";

/** What the free Plan keeps of Share links. */
export const FREE_SHARE_LINKS = `The free plan keeps ${FREE_SHARE_LINK_CAP} Share links.`;

/** What a Writer reads at the Share link cap. */
export const SHARE_LINK_CAP_REFUSAL = `${FREE_SHARE_LINKS} Unpublish a Story or stop sharing a Template to make room. ${PAID_SHARE_LINKS}`;

/** The most words a Plan stores across all Stories. */
export function wordAllowanceFor(plan: Plan): number {
  return WORD_ALLOWANCES[plan];
}

/** The Word ceiling: the most words a write may leave stored. */
export function wordCeilingFor(plan: Plan, wordTotalBefore: number): number {
  return Math.max(wordAllowanceFor(plan), wordTotalBefore);
}

/** Whether a change to the Word total may store. */
export function fitsAllowance(plan: Plan, totals: Readonly<{ before: number; after: number }>): boolean {
  return totals.after <= wordCeilingFor(plan, totals.before);
}

/** A whole number as shown to a Writer, like 25,000. */
export function formatWords(words: number): string {
  return words.toLocaleString("en-US");
}

/** What a Writer reads when words would pass their Word allowance. */
export function allowanceRefusalFor(plan: Plan): string {
  return `The ${plan} plan stores ${formatWords(wordAllowanceFor(plan))} words. Delete some words to add more.`;
}

const STORAGE_CEILING_MEGABYTES = 32;

/** The most bytes of text a Writer may store. */
export const STORAGE_CEILING_BYTES = STORAGE_CEILING_MEGABYTES * 1024 * 1024;

/** What a Writer reads when text would pass the Storage ceiling. */
export const STORAGE_REFUSAL = `An account stores ${STORAGE_CEILING_MEGABYTES} MB of text. Delete some text to add more.`;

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
