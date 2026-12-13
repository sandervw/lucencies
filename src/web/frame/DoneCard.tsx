// A Done card's look and label, in the editor and the lists.

type Marked = Readonly<{ isDone: boolean }> | undefined;

/** A card's classes; a Done card turns to painting. */
export const doneCardClass = (cardClass: string, marked: Marked): string =>
  marked?.isDone === true ? `${cardClass} done` : cardClass;

/** Names a Done card to screen readers. */
export const DoneLabel = ({ marked }: { readonly marked: Marked }) =>
  marked?.isDone === true ? <span className="visually-hidden">Done</span> : null;
