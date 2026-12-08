import { useEffect, useRef, useState } from "react";

import {
  SHARE_LINK_CAP_REFUSAL,
  mayAddShareLink,
  mayShare,
  shareLinksUsedFor,
  type MeResponse,
} from "../../core/accounts/index";
import { TREE_KIND_NAMES, hasChangedSincePublished, type ShareLink, type Tree } from "../../core/trees/index";
import { useAccount, useShareLinks, type Account, type ShareLinks } from "../api-client/index";
import { useNotices } from "../frame/index";

import { Dialog, type ShareDialogProps } from "./share-dialog-parts";
import { PublishDialog, PublishedDialog } from "./StoryShareDialogs";
import { ShareTemplateDialog, SharedTemplateDialog } from "./TemplateShareDialogs";

// The sidebar button names what its dialog will do or show.
function labelFor(tree: Tree, link: ShareLink | undefined): string {
  if (link === undefined) {
    return tree.kind === "story" ? "Publish" : "Share";
  }
  if (link.kind === "template") {
    return "Shared";
  }
  return hasChangedSincePublished(link) ? "Published, changed" : "Published";
}

const AccountLink = () => (
  <a className="button" href="/account">
    Go to Account
  </a>
);

const CancelButton = ({ onClose }: { readonly onClose: () => void }) => (
  <button className="button-plain" type="button" autoFocus onClick={onClose}>
    Cancel
  </button>
);

// Shown before a Writer has chosen a Pen name.
const PenNameDialog = ({ onClose }: { readonly onClose: () => void }) => (
  <Dialog title="Choose a Pen name first" onClose={onClose}>
    <p>Anyone with the link sees your Pen name under the title. They never see your email.</p>
    <div className="display-flex gap-medium">
      <AccountLink />
      <CancelButton onClose={onClose} />
    </div>
  </Dialog>
);

interface CapDialogProps {
  readonly links: readonly ShareLink[];
  readonly onClose: () => void;
}

// Shown when every Share link the Plan keeps is in use.
const CapDialog = ({ links, onClose }: CapDialogProps) => (
  <Dialog title="No Share links left" onClose={onClose}>
    <p>{SHARE_LINK_CAP_REFUSAL}</p>
    <ul className="list display-flex-column gap-small">
      {links.map((link) => (
        <li key={link.token}>
          {link.name}, a {TREE_KIND_NAMES[link.kind].one}
        </li>
      ))}
    </ul>
    <div className="display-flex gap-medium">
      <AccountLink />
      <a className="button" href="/pricing">
        Upgrade
      </a>
      <CancelButton onClose={onClose} />
    </div>
  </Dialog>
);

// What a dialog needs: the Writer's account and their Share links.
type Facts =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "failed" }>
  | Readonly<{ status: "ready"; meResponse: MeResponse; links: readonly ShareLink[] }>;

function factsFrom(account: Account, shareLinks: ShareLinks): Facts {
  const hasFailed = account.status === "failed" || shareLinks.status === "failed";
  if (hasFailed) {
    return { status: "failed" };
  }
  const isReady = account.status === "ready" && shareLinks.status === "ready";
  return isReady ? { status: "ready", meResponse: account.meResponse, links: shareLinks.links } : { status: "loading" };
}

interface OpenDialogProps {
  readonly tree: Tree;
  readonly facts: Facts;
  readonly onChanged: () => void;
  readonly onClose: () => void;
}

// The dialog for where this Tree and its Writer stand.
const OpenDialog = ({ tree, facts, onChanged, onClose }: OpenDialogProps) => {
  if (facts.status === "loading") {
    return null;
  }
  if (facts.status === "failed") {
    return (
      <Dialog title="Couldn't load sharing" onClose={onClose}>
        <p role="alert">Reload the page and try again.</p>
        <CancelButton onClose={onClose} />
      </Dialog>
    );
  }
  const { links } = facts;
  const { penName, plan } = facts.meResponse;
  const link = links.find((candidate) => candidate.treeId === tree.id);
  if (!mayShare(penName)) {
    return <PenNameDialog onClose={onClose} />;
  }
  const usedNote = shareLinksUsedFor(plan, links.length);
  const shared: ShareDialogProps = { tree, penName, usedNote, onChanged, onClose };
  if (link !== undefined) {
    return link.kind === "story" ? (
      <PublishedDialog {...shared} link={link} />
    ) : (
      <SharedTemplateDialog {...shared} link={link} />
    );
  }
  if (!mayAddShareLink(plan, links.length)) {
    return <CapDialog links={links} onClose={onClose} />;
  }
  return tree.kind === "story" ? <PublishDialog {...shared} /> : <ShareTemplateDialog {...shared} />;
};

interface ShareButtonProps {
  readonly tree: Tree;
  /** True while an Edit is on its way to the server. */
  readonly isSaving: boolean;
  /** Called after the Share link changes. */
  readonly onShareChanged: () => void;
}

/** Publish for a Story, Share for a Template, and their dialogs. */
export const ShareButton = ({ tree, isSaving, onShareChanged }: ShareButtonProps) => {
  const { account } = useAccount();
  const { shareLinks, reload } = useShareLinks();
  const { refresh } = useNotices();
  // Publishing and sharing may earn achievements and badges.
  const changed = () => {
    reload();
    refresh();
    onShareChanged();
  };
  const [isOpen, setOpen] = useState(false);
  const wasSaving = useRef(false);

  // A stored Edit can leave a published Story changed.
  useEffect(() => {
    const hasJustSaved = wasSaving.current && !isSaving;
    if (hasJustSaved) reload();
    wasSaving.current = isSaving;
  }, [isSaving, reload]);

  const facts = factsFrom(account, shareLinks);
  const link = facts.status === "ready" ? facts.links.find((candidate) => candidate.treeId === tree.id) : undefined;

  return (
    <>
      <button className="button" type="button" onClick={() => setOpen(true)}>
        {labelFor(tree, link)}
      </button>
      {isOpen ? <OpenDialog tree={tree} facts={facts} onChanged={changed} onClose={() => setOpen(false)} /> : null}
    </>
  );
};
