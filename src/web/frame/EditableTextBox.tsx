import { Extension } from "@tiptap/core";
import Bold from "@tiptap/extension-bold";
import Document from "@tiptap/extension-document";
import HardBreak from "@tiptap/extension-hard-break";
import Italic from "@tiptap/extension-italic";
import { BulletList, ListItem, ListKeymap, OrderedList } from "@tiptap/extension-list";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { Placeholder, UndoRedo } from "@tiptap/extensions";
import { Node as DocumentNode, Slice } from "@tiptap/pm/model";
import { Plugin, type Transaction } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef, type RefObject } from "react";

import { StillTextBox, type TakeChange, type TextBoxProps } from "./StillTextBox";
import { documentOf, textOfDocument } from "./text-document";

// Items stay one level deep; Tab leaves the box, as before.
const FlatListItem = ListItem.extend({
  addKeyboardShortcuts() {
    return { Enter: () => this.editor.commands.splitListItem(this.name) };
  },
});

// Keys the editor handles itself, named as a textarea names them.
const KEY_INPUTS: Readonly<Record<string, string>> = {
  Enter: "insertParagraph",
  Backspace: "deleteContentBackward",
  Delete: "deleteContentForward",
  "Control+Backspace": "deleteWordBackward",
  "Control+Delete": "deleteWordForward",
};

// A shortcut like Ctrl+B or Ctrl+Z was not typed.
const keyInputOf = (event: KeyboardEvent): string | undefined => {
  if (event.metaKey || event.altKey) return undefined;
  return KEY_INPUTS[event.ctrlKey ? `Control+${event.key}` : event.key];
};

// Every change the Writer makes passes takeChange, or never happens.
const guardOf = (takeChange: RefObject<TakeChange>) =>
  Extension.create({
    name: "guard",
    addProseMirrorPlugins: () => {
      // The last input, named as the browser names it.
      let lastInput: string | undefined;
      const inputTypeOf = (transaction: Transaction) => (transaction.getMeta("uiEvent") === undefined ? lastInput : undefined);
      const handleDOMEvents = {
        keydown: (_view: unknown, event: KeyboardEvent) => {
          lastInput = keyInputOf(event);
          return false;
        },
        beforeinput: (_view: unknown, event: InputEvent) => {
          lastInput = event.inputType;
          return false;
        },
      };
      const filterTransaction = (transaction: Transaction) => {
        const isFromOutside = transaction.getMeta("preventUpdate") === true;
        if (!transaction.docChanged || isFromOutside) return true;
        const text = textOfDocument(transaction.doc.toJSON());
        return takeChange.current({ text, inputType: inputTypeOf(transaction) });
      };
      return [new Plugin({ props: { handleDOMEvents }, filterTransaction })];
    },
  });

const attributesOf = (label: string, placeholder: string, rows: number) => ({
  class: "text-box",
  role: "textbox",
  "aria-multiline": "true",
  "aria-label": label,
  "aria-placeholder": placeholder,
  style: `--rows: ${rows}`,
});

/** The text box's editor, with bold, italics, and lists. */
export const EditableTextBox = ({ label, placeholder, text, rows, onChange, onBlur }: TextBoxProps) => {
  const takeChange = useRef(onChange);
  const leave = useRef(onBlur);
  const shownPlaceholder = useRef(placeholder);
  // The text this box last wrote or was given.
  const known = useRef(text);
  takeChange.current = (change) => {
    const isTaken = onChange(change);
    if (isTaken) known.current = change.text;
    return isTaken;
  };
  leave.current = onBlur;
  shownPlaceholder.current = placeholder;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      Document,
      Paragraph,
      Text,
      HardBreak,
      Bold,
      Italic,
      BulletList,
      OrderedList,
      FlatListItem,
      ListKeymap,
      UndoRedo,
      Placeholder.configure({ placeholder: () => shownPlaceholder.current }),
      guardOf(takeChange),
    ],
    content: documentOf(text),
    editorProps: {
      attributes: attributesOf(label, placeholder, rows),
      // The caret scrolls flush to the bottom, as a textarea's does.
      scrollMargin: { top: 0, right: 0, bottom: 0, left: 0 },
      // Pasted text reads as Markdown, like the stored text.
      clipboardTextParser: (pasted, _context, _plain, view) =>
        Slice.maxOpen(DocumentNode.fromJSON(view.state.schema, documentOf(pasted)).content),
    },
    onBlur: () => leave.current(),
  });

  useEffect(() => {
    editor?.setOptions({ editorProps: { ...editor.options.editorProps, attributes: attributesOf(label, placeholder, rows) } });
  }, [editor, label, placeholder, rows]);

  // A text changed elsewhere, like a reload, replaces the box's.
  useEffect(() => {
    if (editor === null || text === known.current) return;
    known.current = text;
    editor.commands.setContent(documentOf(text), { emitUpdate: false });
  }, [editor, text]);

  if (editor === null) return <StillTextBox label={label} placeholder={placeholder} text={text} rows={rows} />;
  return <EditorContent editor={editor} />;
};
