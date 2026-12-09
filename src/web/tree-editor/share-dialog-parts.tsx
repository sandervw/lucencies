import { useState } from "react";
import type { ReactNode } from "react";

import { shareLinkPagePath } from "../../core/site/index";
import type { ShareLink, Tree, TreeKind } from "../../core/trees/index";
import { describeProblem, endShareLink } from "../api-client/index";
import { Modal } from "../frame/index";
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
export const Dialog = ({ title, onClose, children }: DialogProps) => (
  <Modal label={title} role="dialog" className=" modal-wide" onClose={onClose}>
    <h2 className="page-title">{title}</h2>
    {children}
  </Modal>
);

/** The Share link's address, with a button that copies it. */
export const LinkRow = ({ token }: { readonly token: string }) => {
  const [copying, setCopying] = useState<"idle" | "copied" | "failed">("idle");
  const address = `${window.location.origin}${shareLinkPagePath(token)}`;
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

/** What a live Share link is called, by the kind of Tree. */
export const SHARED_VERBS: Readonly<Record<TreeKind, string>> = { story: "Published", template: "Shared" };

/** The promise every Publish and Share dialog makes. */
export const KEEP_RIGHTS = "You keep all rights to your work.";

/** The Pen name a Tree is about to be shared under. */
export const PenNameLine = ({ tree, penName }: Pick<ShareDialogProps, "tree" | "penName">) => (
  <p>
    {SHARED_VERBS[tree.kind]} as <strong>{penName}</strong>, your Pen name.
  </p>
);

/** The note under a dialog about to share a Tree. */
export const UnlistedNote = ({ usedNote }: Pick<ShareDialogProps, "usedNote">) => (
  <p className="page-meta">Search engines are asked not to list it. {usedNote}</p>
);

/** The note under a dialog for a live Share link. */
export const LiveNote = ({ tree, penName, usedNote }: Pick<ShareDialogProps, "tree" | "penName" | "usedNote">) => (
  <p className="page-meta">
    {SHARED_VERBS[tree.kind]} as {penName}. {KEEP_RIGHTS} {usedNote}
  </p>
);

interface CloseButtonProps {
  readonly label: "Cancel" | "Close";
  /** Whether the button takes focus when the dialog opens. */
  readonly isFocused: boolean;
  readonly onClose: () => void;
}

/** The plain button that closes a dialog. */
export const CloseButton = ({ label, isFocused, onClose }: CloseButtonProps) => (
  <button className="button-plain" type="button" autoFocus={isFocused} onClick={onClose}>
    {label}
  </button>
);

interface EndLinkButtonProps extends Pick<ShareDialogProps, "tree" | "onChanged" | "onClose"> {
  readonly label: string;
  /** The problem line if ending the link fails. */
  readonly failure: string;
  readonly onFailed: (problem: string) => void;
}

/** Ends the Tree's Share link, then closes the dialog. */
export const EndLinkButton = ({ tree, label, failure, onChanged, onClose, onFailed }: EndLinkButtonProps) => {
  const end = () =>
    endShareLink(tree.id).then(
      () => {
        onChanged();
        onClose();
      },
      (error: unknown) => onFailed(describeProblem(error, failure)),
    );
  return (
    <button className="button-danger" type="button" onClick={end}>
      {label}
    </button>
  );
};

/** What went wrong, when something did. */
export const Problem = ({ text }: { readonly text: string | undefined }) =>
  text === undefined ? null : <p role="alert">{text}</p>;
