import type { Refused } from "./use-tree-editor";

/** A refusal as an alert; an allowance one links to Pricing. */
export const RefusalLine = ({ refused }: { readonly refused: Refused | undefined }) =>
  refused === undefined ? null : (
    <p role="alert">
      {refused.reason}
      {refused.offersPricing ? (
        <a className="link" href="/pricing">
          See Pricing
        </a>
      ) : null}
    </p>
  );
