import type { Problem } from "./use-tree-editor";

/** A Problem as an alert; an allowance Refusal links to Pricing. */
export const ProblemLine = ({ problem }: { readonly problem: Problem | undefined }) =>
  problem === undefined ? null : (
    <p role="alert">
      {problem.reason}
      {problem.offersPricing ? (
        <a className="link" href="/pricing">
          See Pricing
        </a>
      ) : null}
    </p>
  );
