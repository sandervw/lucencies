// The reader's bookmark: kept per Share link, measured from the page.

/** A Part, and a paragraph within it. */
export type Bookmark = Readonly<{ part: number; paragraph: number }>;

/** Where the page is read to, and how many words that is. */
export type Reached = Readonly<{ bookmark: Bookmark; wordsRead: number }>;

const START: Bookmark = { part: 0, paragraph: 0 };

const keyOf = (token: string): string => `lucencies-bookmark-${token}`;

/** The bookmark saved for this link, or the Story's start. */
export function savedBookmark(token: string, partCount: number): Bookmark {
  const saved = /^(\d+):(\d+)$/.exec(window.localStorage.getItem(keyOf(token)) ?? "");
  const part = Number(saved?.[1] ?? 0);
  const paragraph = Number(saved?.[2] ?? 0);
  return part < partCount ? { part, paragraph } : START;
}

/** Keep the bookmark for the next visit. */
export function saveBookmark(token: string, bookmark: Bookmark): void {
  window.localStorage.setItem(keyOf(token), `${bookmark.part}:${bookmark.paragraph}`);
}

const topOf = (element: Element): number => element.getBoundingClientRect().top;
const bottomOf = (element: Element): number => element.getBoundingClientRect().bottom;
const numberIn = (element: HTMLElement, name: string): number => Number(element.dataset[name]);

/** Reading starts a gap below the stuck top bar. */
export function readingLine(): number {
  const bar = document.querySelector("nav");
  if (bar === null) throw new Error("The read page has no top bar");
  const layout = bar.parentElement;
  if (layout === null) throw new Error("The read page's top bar has no layout around it");
  return parseFloat(getComputedStyle(bar).top) + bar.offsetHeight + parseFloat(getComputedStyle(layout).rowGap);
}

// The paragraphs on the page, each marked with its bookmark.
const shownParagraphs = (text: HTMLElement): HTMLElement[] => [
  ...text.querySelectorAll<HTMLElement>("[data-paragraph]"),
];

// The Parts on the page, in order.
const shownSections = (text: HTMLElement): HTMLElement[] => [
  ...text.querySelectorAll<HTMLElement>("section[data-part]"),
];

/** The first part number shown, and the last. */
export function shownRange(text: HTMLElement): Readonly<{ first: number; last: number }> | undefined {
  const sections = shownSections(text);
  const first = sections[0];
  const last = sections.at(-1);
  if (first === undefined) return undefined;
  if (last === undefined) return undefined;
  return { first: numberIn(first, "part"), last: numberIn(last, "part") };
}

/** The bookmark at the reading line, and the words read. */
export function reachedIn(text: HTMLElement): Reached | undefined {
  const shown = shownParagraphs(text);
  const line = readingLine();
  const first = shown.find((paragraph) => bottomOf(paragraph) > line) ?? shown.at(-1);
  if (first === undefined) return undefined;
  const read = shown.filter((paragraph) => bottomOf(paragraph) <= window.innerHeight).at(-1);
  const wordsRead = read === undefined ? numberIn(first, "before") : numberIn(read, "before") + numberIn(read, "words");
  return { bookmark: { part: numberIn(first, "part"), paragraph: numberIn(first, "paragraph") }, wordsRead };
}

/** Bring a bookmark, or its Part's heading, under the top bar. */
export function scrollToBookmark(text: HTMLElement, bookmark: Bookmark): void {
  // The Story's first Part opens at the page's top, under the title.
  const isStoryStart = bookmark.part === 0 && bookmark.paragraph === 0;
  if (isStoryStart) {
    window.scrollTo(0, 0);
    return;
  }
  const selector =
    bookmark.paragraph === 0
      ? `section[data-part="${bookmark.part}"]`
      : `[data-part="${bookmark.part}"][data-paragraph="${bookmark.paragraph}"]`;
  const target = text.querySelector(selector) ?? text;
  window.scrollBy(0, topOf(target) - readingLine());
}

/** Change the text, then scroll so the words in view stay put. */
export function keepingView(text: HTMLElement): () => void {
  const anchor = shownParagraphs(text).find((paragraph) => bottomOf(paragraph) > 0);
  if (anchor === undefined) return () => undefined;
  const before = topOf(anchor);
  return () => window.scrollBy(0, topOf(anchor) - before);
}
