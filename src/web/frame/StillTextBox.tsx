import type { Lines } from "./Clamp";
import { ShownLines } from "./ShownText";

/** A change to the text; a paste or drop has none. */
export type TextChange = Readonly<{ text: string; inputType: string | undefined }>;

/** Takes a change; returns false to refuse it. */
export type TakeChange = (change: TextChange) => boolean;

/** What every text box takes. */
export interface TextBoxProps {
  readonly label: string;
  readonly placeholder: string;
  readonly text: string;
  /** Lines shown before the "…". */
  readonly lines: Lines;
  readonly onChange: TakeChange;
  readonly onBlur: () => void;
}

/** What the text box's editor takes. */
export type EditorProps = Omit<TextBoxProps, "lines">;

type StillTextBoxProps = Pick<TextBoxProps, "label" | "placeholder" | "text">;

/** The text box as it looks before its editor loads. */
export const StillTextBox = ({ label, placeholder, text }: StillTextBoxProps) => (
  <div>
    <div className="text-box" aria-label={label} aria-placeholder={placeholder}>
      <ShownLines text={text} />
    </div>
  </div>
);
