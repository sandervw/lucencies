import type { CSSProperties } from "react";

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
  /** Lines shown before the box scrolls. */
  readonly rows: number;
  readonly onChange: TakeChange;
  readonly onBlur: () => void;
}

type StillTextBoxProps = Pick<TextBoxProps, "label" | "placeholder" | "text" | "rows">;

/** The text box as it looks before its editor loads. */
export const StillTextBox = ({ label, placeholder, text, rows }: StillTextBoxProps) => (
  <div>
    <div className="text-box" style={{ "--rows": rows } as CSSProperties} aria-label={label} aria-placeholder={placeholder}>
      <ShownLines text={text} />
    </div>
  </div>
);
