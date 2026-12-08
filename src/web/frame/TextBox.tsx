import { Suspense, lazy } from "react";

import { StillTextBox, type TextBoxProps } from "./StillTextBox";

// The editor loads apart, and starts loading at once.
const loadingEditor = import("./EditableTextBox");
const LazyEditableTextBox = lazy(async () => ({ default: (await loadingEditor).EditableTextBox }));

/** A text box with bold, italics, and lists, kept as Markdown. */
export const TextBox = (props: TextBoxProps) => (
  <Suspense fallback={<StillTextBox label={props.label} placeholder={props.placeholder} text={props.text} rows={props.rows} />}>
    <LazyEditableTextBox {...props} />
  </Suspense>
);
