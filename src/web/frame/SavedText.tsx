import { useState } from "react";

import { TextBox } from "./TextBox";

interface SavedTextProps {
  readonly label: string;
  readonly text: string;
  readonly onSave: (text: string) => void;
}

/** A text box that saves when the Writer leaves it. */
export const SavedText = ({ label, text, onSave }: SavedTextProps) => {
  const [draft, setDraft] = useState(text);
  const save = () => {
    if (draft !== text) onSave(draft);
  };
  return (
    <TextBox
      label={label}
      placeholder="Write something here..."
      lines={3}
      text={draft}
      onChange={(change) => {
        setDraft(change.text);
        return true;
      }}
      onBlur={save}
    />
  );
};
