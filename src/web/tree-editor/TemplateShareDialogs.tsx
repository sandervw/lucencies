import { useState } from "react";

import { END_LINK_LABELS, type TemplateLink } from "../../core/trees/index";
import { describeProblem, shareTemplate } from "../api-client/index";
import { dateOf } from "../frame/index";

import {
  CloseButton,
  Dialog,
  EndLinkButton,
  KEEP_RIGHTS,
  LinkRow,
  LiveNote,
  PenNameLine,
  Problem,
  UnlistedNote,
  type LiveShareDialogProps,
  type ShareDialogProps,
} from "./share-dialog-parts";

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
      <PenNameLine tree={tree} penName={penName} />
      <p>
        <strong>{KEEP_RIGHTS}</strong>
      </p>
      <UnlistedNote usedNote={usedNote} />
      <Problem text={problem} />
      <div className="display-flex gap-medium">
        <button className="button" type="button" autoFocus onClick={share}>
          Share
        </button>
        <CloseButton label="Cancel" isFocused={false} onClose={onClose} />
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
  return (
    <Dialog title={`${tree.root.name} is shared`} onClose={onClose}>
      <LinkRow token={link.token} />
      <p>Shared since {dateOf(link.createdAt)}. The link shows the Template as it is now.</p>
      <LiveNote tree={tree} penName={penName} usedNote={usedNote} />
      <Problem text={problem} />
      <div className="display-flex gap-medium">
        <EndLinkButton
          tree={tree}
          label={END_LINK_LABELS.template}
          failure="Couldn't stop sharing. Try again."
          onChanged={onChanged}
          onClose={onClose}
          onFailed={setProblem}
        />
        <CloseButton label="Close" isFocused onClose={onClose} />
      </div>
    </Dialog>
  );
};
