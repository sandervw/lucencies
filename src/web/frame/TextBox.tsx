import { Suspense, lazy } from "react";

import { Clamp } from "./Clamp";
import { StillTextBox, type TextBoxProps } from "./StillTextBox";

// The editor loads apart, when a box first shows.
const LazyEditableTextBox = lazy(async () => ({ default: (await import("./EditableTextBox")).EditableTextBox }));

/** A text box with bold, italics, and lists, kept as Markdown. */
export const TextBox = ({ lines, ...props }: TextBoxProps) => (
  <Clamp lines={lines}>
    <Suspense fallback={<StillTextBox label={props.label} placeholder={props.placeholder} text={props.text} />}>
      <LazyEditableTextBox {...props} />
    </Suspense>
  </Clamp>
);
