import { useState } from "react";

import type { TemplateLink } from "../../core/trees/index";
import { describeProblem, endShareLink, shareTemplate } from "../api-client/index";
import { dateOf } from "../frame/index";

import { Dialog, LinkRow, Problem, type LiveShareDialogProps, type ShareDialogProps } from "./share-dialog-parts";

/** A Template about to be shared. */
export const ShareTemplateDialog = ({ tree, penName, usedNote, onChanged, onClose }: ShareDialogProps) => {
  const [problem, setProblem] = useState<string>();
  const share = () =>
    shareTemplate(tree.id).then(onChanged, (error: unknown) =>
      setProblem(describeProblem(error, "Couldn't share. Try again.")),
    );
  return (
    <Dialog title={`Share ${tree.root.name}`} onClose={onClose}>
      <p>
        Anyone with the link can read this Template, notes included, and copy it into their own Templates. A copy is
        theirs to keep and change. Nobody but you can change yours.
      </p>
      <p>The link always shows the Template as it is now.</p>
      <p>
        Shared as <strong>{penName}</strong>, your Pen name.
      </p>
      <p>
        <strong>You keep all rights to your work.</strong>
      </p>
      <p className="page-meta">Search engines are asked not to list it. {usedNote}</p>
      <Problem text={problem} />
      <div className="display-flex gap-medium">
        <button className="button" type="button" autoFocus onClick={share}>
          Share
        </button>
        <button className="button-plain" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
};

/** A shared Template: its Share link, and Stop sharing. */
export const SharedTemplateDialog = ({
  tree,
  link,
  penName,
  usedNote,
  onChanged,
  onClose,
}: LiveShareDialogProps<TemplateLink>) => {
  const [problem, setProblem] = useState<string>();
  const stopSharing = () =>
    endShareLink(tree.id).then(
      () => {
        onChanged();
        onClose();
      },
      (error: unknown) => setProblem(describeProblem(error, "Couldn't stop sharing. Try again.")),
    );
  return (
    <Dialog title={`${tree.root.name} is shared`} onClose={onClose}>
      <LinkRow token={link.token} />
      <p>Shared since {dateOf(link.createdAt)}. The link shows the Template as it is now.</p>
      <p className="page-meta">
        Shared as {penName}. You keep all rights to your work. {usedNote}
      </p>
      <Problem text={problem} />
      <div className="display-flex gap-medium">
        <button className="button-danger" type="button" onClick={stopSharing}>
          Stop sharing
        </button>
        <button className="button-plain" type="button" autoFocus onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
};
