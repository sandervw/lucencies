import { useState } from "react";

import { penNameProblem } from "../../core/accounts/index";
import { describeProblem, savePenName } from "../api-client/index";

type Note = Readonly<{ role: "status" | "alert"; text: string }>;

interface PenNameFieldProps {
  readonly penName: string | null;
  readonly onSaved: () => void;
}

/** The Pen name a Writer shows on what they publish or share. */
export const PenNameField = ({ penName, onSaved }: PenNameFieldProps) => {
  const [typed, setTyped] = useState(penName ?? "");
  const [note, setNote] = useState<Note>();

  const save = () => {
    const problem = penNameProblem(typed);
    if (problem !== undefined) {
      setNote({ role: "alert", text: problem });
      return;
    }
    savePenName(typed).then(
      () => {
        setNote({ role: "status", text: "Saved." });
        onSaved();
      },
      (error: unknown) =>
        setNote({ role: "alert", text: describeProblem(error, "Couldn't save your Pen name. Try again.") }),
    );
  };

  return (
    <>
      <h2 className="page-title">
        <label htmlFor="pen-name">Pen name</label>
      </h2>
      <div className="display-flex gap-small">
        <input
          className="input flex-child-grow"
          id="pen-name"
          type="text"
          autoComplete="off"
          placeholder="The name shown on what you share"
          value={typed}
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
        <button className="button" type="button" onClick={save}>
          Save
        </button>
      </div>
      {note === undefined ? null : <p role={note.role}>{note.text}</p>}
      <p className="page-meta">
        Anyone with the link sees your Pen name on what you publish or share. They never see your email. You need a Pen
        name to publish or share.
      </p>
    </>
  );
};
