import { useState } from "react";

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
    <textarea
      className="input"
      aria-label={label}
      placeholder="Write something here..."
      rows={3}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={save}
    />
  );
};
