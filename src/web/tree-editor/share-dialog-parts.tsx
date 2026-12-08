import { useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import { readPathOf, type ShareLink, type Tree } from "../../core/trees/index";
import "./share-dialog-parts.css";

/** What every Publish and Share dialog is told. */
export interface ShareDialogProps {
  readonly tree: Tree;
  readonly penName: string;
  /** The Share links used; undefined when the Plan has no cap. */
  readonly usedNote: string | undefined;
  /** Called after the Writer's Share links changed. */
  readonly onChanged: () => void;
  readonly onClose: () => void;
}

/** A dialog for a Tree that has its Share link. */
export interface LiveShareDialogProps<Link extends ShareLink> extends ShareDialogProps {
  readonly link: Link;
}

interface DialogProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** A titled card over the screen; Escape or the backdrop closes it. */
export const Dialog = ({ title, onClose, children }: DialogProps) =>
  // The sticky sidebar would stack it under the editor's cards.
  createPortal(
    <>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <div className="display-flex-column gap-medium">
          <h2 className="page-title">{title}</h2>
          {children}
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </>,
    document.body,
  );

/** The Share link's address, with a button that copies it. */
export const LinkRow = ({ token }: { readonly token: string }) => {
  const [copying, setCopying] = useState<"idle" | "copied" | "failed">("idle");
  const address = `${window.location.origin}${readPathOf(token)}`;
  const copy = () =>
    navigator.clipboard.writeText(address).then(
      () => setCopying("copied"),
      (error: unknown) => {
        console.error("Couldn't copy the Share link", error);
        setCopying("failed");
      },
    );
  return (
    <>
      <div className="display-flex gap-small">
        <input className="input flex-child-grow" aria-label="Share link" readOnly value={address} />
        <button className="button" type="button" onClick={copy}>
          {copying === "copied" ? "Copied" : "Copy link"}
        </button>
      </div>
      {copying === "failed" ? <p role="alert">Couldn&apos;t copy the link. Select it and copy it yourself.</p> : null}
    </>
  );
};

/** The tick that shows or hides Node names on a published Story. */
export const HeadingsTick = ({
  isOn,
  onChange,
}: {
  readonly isOn: boolean;
  readonly onChange: (isOn: boolean) => void;
}) => (
  <label className="display-flex gap-small">
    <input
      type="checkbox"
      checked={isOn}
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
    <span>Show names as headings</span>
  </label>
);

/** What went wrong, when something did. */
export const Problem = ({ text }: { readonly text: string | undefined }) =>
  text === undefined ? null : <p role="alert">{text}</p>;
