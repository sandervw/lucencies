import { useState } from "react";

import { hasChangedSincePublished, type StoryLink } from "../../core/trees/index";
import { describeProblem, endShareLink, publishStory, setHeadings } from "../api-client/index";
import { dateOf } from "../frame/index";

import {
  Dialog,
  HeadingsTick,
  LinkRow,
  Problem,
  type LiveShareDialogProps,
  type ShareDialogProps,
} from "./share-dialog-parts";

/** A Story about to be published. */
export const PublishDialog = ({ tree, penName, usedNote, onChanged, onClose }: ShareDialogProps) => {
  const [showHeadings, setShowHeadings] = useState(true);
  const [problem, setProblem] = useState<string>();
  const publish = () =>
    publishStory(tree.id, { showHeadings }).then(onChanged, (error: unknown) =>
      setProblem(describeProblem(error, "Couldn't publish. Try again.")),
    );
  return (
    <Dialog title={`Publish ${tree.root.name}`} onClose={onClose}>
      <p>
        Anyone with the link can read this Story as it is now. They see its text. They never see your notes, Word
        limits, or what is Done.
      </p>
      <HeadingsTick isOn={showHeadings} onChange={setShowHeadings} />
      <p>
        Published as <strong>{penName}</strong>, your Pen name.
      </p>
      <p>
        <strong>You keep all rights to your work.</strong> Publishing only lets us show it to people who have the link,
        until you unpublish.
      </p>
      <p className="page-meta">Search engines are asked not to list it. {usedNote}</p>
      <Problem text={problem} />
      <div className="display-flex gap-medium">
        <button className="button" type="button" autoFocus onClick={publish}>
          Publish
        </button>
        <button className="button-plain" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
};

/** A published Story: its Share link, Republish, and Unpublish. */
export const PublishedDialog = ({
  tree,
  link,
  penName,
  usedNote,
  onChanged,
  onClose,
}: LiveShareDialogProps<StoryLink>) => {
  const [showHeadings, setShowHeadings] = useState(link.showHeadings);
  const [problem, setProblem] = useState<string>();
  const isChanged = hasChangedSincePublished(link);
  const publishedOn = dateOf(link.publishedAt);

  const fail = (fallback: string) => (error: unknown) => setProblem(describeProblem(error, fallback));
  const changeHeadings = (isOn: boolean) => {
    setShowHeadings(isOn);
    setHeadings(tree.id, { showHeadings: isOn }).then(onChanged, (error: unknown) => {
      setShowHeadings(!isOn);
      fail("Couldn't change the headings. Try again.")(error);
    });
  };
  const republish = () => publishStory(tree.id, { showHeadings }).then(onChanged, fail("Couldn't republish. Try again."));
  const unpublish = () =>
    endShareLink(tree.id).then(() => {
      onChanged();
      onClose();
    }, fail("Couldn't unpublish. Try again."));

  return (
    <Dialog title={`${tree.root.name} is published`} onClose={onClose}>
      <LinkRow token={link.token} />
      {isChanged ? (
        <p>
          <strong>Changed since published.</strong> The link still shows the Story as it was on {publishedOn}.
        </p>
      ) : (
        <p>Published on {publishedOn}. The link shows the Story as it was then.</p>
      )}
      <HeadingsTick isOn={showHeadings} onChange={changeHeadings} />
      <p className="page-meta">
        Published as {penName}. You keep all rights to your work. {usedNote}
      </p>
      <Problem text={problem} />
      <div className="display-flex gap-medium">
        {isChanged ? (
          <button className="button" type="button" onClick={republish}>
            Republish
          </button>
        ) : null}
        <button className="button-danger" type="button" onClick={unpublish}>
          Unpublish
        </button>
        <button className="button-plain" type="button" autoFocus onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
};
