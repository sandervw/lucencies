/** The reader's page: a long Story that unrolls as it is read. */

const PLACE_KEY = "lucencies-mockup-place";
const KEPT_CHAPTERS = 3;
const LOAD_AHEAD = 600;

const reader = document.documentElement;
const text = document.querySelector("#text");
const contents = document.querySelector("#contents");

const chapters = OUTLINE.map(([name], number) => ({ name, number }));
const scenes = OUTLINE.flatMap(([, names], chapter) => names.map((name) => ({ name, chapter }))).map(
  (scene, number) => ({ ...scene, number }),
);
const paragraphs = scenes.flatMap((scene) =>
  paragraphsFor(scene.number).map((words) => ({
    words,
    chapter: scene.chapter,
    scene: scene.number,
    count: words.split(/\s+/).length,
  })),
);
// Number each paragraph and count the words before it.
paragraphs.forEach((paragraph, index) => {
  const earlier = paragraphs[index - 1];
  paragraph.index = index;
  paragraph.before = earlier === undefined ? 0 : earlier.before + earlier.count;
});
const wordTotal = paragraphs.at(-1).before + paragraphs.at(-1).count;

const savedIndex = () => Number(localStorage.getItem(PLACE_KEY) ?? 0);
const firstIndexOf = (number) => paragraphs.find((paragraph) => paragraph.chapter === number).index;
const shownParagraphs = () => [...text.querySelectorAll("p[data-index]")];
const sections = () => [...text.querySelectorAll("section")];
const topOf = (element) => element.getBoundingClientRect().top;
const bottomOf = (element) => element.getBoundingClientRect().bottom;
// The text fades at its box's edges; reading starts below the fade.
const fade = () => parseFloat(getComputedStyle(text).paddingTop);

/** One scene as headings and paragraphs. */
function sceneMarkup(scene) {
  const body = paragraphs.filter((paragraph) => paragraph.scene === scene.number).map(({ index, words }) => `<p data-index="${index}">${words}</p>`);
  return `<h3>${scene.name}</h3>${body.join("")}`;
}

/** One chapter, ready to place in the text box. */
function sectionFor(chapter) {
  const section = document.createElement("section");
  section.dataset.chapter = chapter.number;
  const inChapter = scenes.filter((scene) => scene.chapter === chapter.number);
  const body = inChapter.map(sceneMarkup).join('<p class="rest" aria-hidden="true">* * *</p>');
  const end = chapter.number === chapters.length - 1 ? '<p class="end">The end</p>' : "";
  section.innerHTML = `<h2>${chapter.name}</h2>${body}${end}`;
  return section;
}

/*============================================
  THE PLACE: saved in the browser, shown as a percentage
  ============================================*/

/** Mark the chapter being read in Contents. */
function markChapter(number) {
  contents.querySelectorAll("a").forEach((link, place) => {
    if (place === number) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

/** Save the reader's place and show how much is read. */
function mark(first, read) {
  localStorage.setItem(PLACE_KEY, first.dataset.index);
  const last = paragraphs[(read ?? first).dataset.index];
  const wordsRead = read === undefined ? last.before : last.before + last.count;
  const share = Math.round((100 * wordsRead) / wordTotal);
  document.querySelector("#percent").textContent = `${share}%`;
  document.querySelector("#meter").style.width = `${share}%`;
  markChapter(paragraphs[first.dataset.index].chapter);
}

/** Work out the place from where the text is scrolled. */
function readScroll() {
  const shown = shownParagraphs();
  const first = shown.find((paragraph) => bottomOf(paragraph) > topOf(text) + fade()) ?? shown.at(-1);
  const read = shown.filter((paragraph) => bottomOf(paragraph) <= bottomOf(text)).at(-1);
  mark(first, read);
}

/** Bring a paragraph to the top, or its chapter's heading. */
function scrollToParagraph(index) {
  const { chapter } = paragraphs[index];
  const isChapterStart = index === firstIndexOf(chapter);
  const target = isChapterStart ? text.querySelector("section") : text.querySelector(`p[data-index="${index}"]`);
  text.scrollTop += topOf(target) - topOf(text) - fade();
}

/*============================================
  THE UNROLLING: chapters arrive when reached; three are kept
  ============================================*/

/** Change the text without moving the words under the reader's eye. */
function keepingPlace(change) {
  const anchor = shownParagraphs().find((paragraph) => bottomOf(paragraph) > topOf(text));
  const before = topOf(anchor);
  change();
  text.scrollTop += topOf(anchor) - before;
}

/** Add the next chapter below, and drop the one furthest above. */
function unrollDown() {
  const number = Number(sections().at(-1).dataset.chapter) + 1;
  if (number >= chapters.length) return;
  keepingPlace(() => {
    text.append(sectionFor(chapters[number]));
    if (sections().length > KEPT_CHAPTERS) sections()[0].remove();
  });
}

/** Add the chapter before above, and drop the one furthest below. */
function unrollUp() {
  const number = Number(sections()[0].dataset.chapter) - 1;
  if (number < 0) return;
  keepingPlace(() => {
    text.prepend(sectionFor(chapters[number]));
    if (sections().length > KEPT_CHAPTERS) sections().at(-1).remove();
  });
}

/** Add a chapter wherever the shown text is about to run out. */
function unroll() {
  if (bottomOf(sections().at(-1)) - bottomOf(text) < LOAD_AHEAD) unrollDown();
  if (topOf(text) - topOf(sections()[0]) < LOAD_AHEAD) unrollUp();
}

/** Open at the reader's chapter; more arrives as they scroll. */
function unrollFrom(index) {
  text.replaceChildren(sectionFor(chapters[paragraphs[index].chapter]));
  scrollToParagraph(index);
  unroll();
}

/** After a scroll, fetch what is needed and note the place. */
function followScroll() {
  unroll();
  readScroll();
}

/*============================================
  THE PAGE: Contents, then the buttons
  ============================================*/

/** A chapter's line in Contents; a number when names are hidden. */
function contentsLine(chapter) {
  const item = document.createElement("li");
  const name = reader.dataset.headings === "on" ? chapter.name : `Part ${chapter.number + 1}`;
  item.innerHTML = `<a href="#">${name}</a>`;
  item.firstChild.addEventListener("click", (event) => {
    event.preventDefault();
    jumpTo(firstIndexOf(chapter.number));
  });
  return item;
}

/** Show the Story at the saved place. */
function showStory() {
  if (reader.dataset.state !== "reading") return;
  contents.replaceChildren(...chapters.map(contentsLine));
  unrollFrom(savedIndex());
  readScroll();
}

/** Jump to a paragraph and show the Story from there. */
function jumpTo(index) {
  localStorage.setItem(PLACE_KEY, index);
  delete reader.dataset.contents;
  showStory();
}

// On a phone, Contents opens over the text.
document.querySelector("#contents-button").addEventListener("click", () => {
  if (reader.dataset.contents === "open") delete reader.dataset.contents;
  else reader.dataset.contents = "open";
});
document.querySelector("#headings").addEventListener("click", () => {
  reader.dataset.headings = reader.dataset.headings === "on" ? "off" : "on";
  showStory();
});
document.querySelector("#forget").addEventListener("click", () => jumpTo(0));
document.querySelector('[data-state-pick="reading"]').addEventListener("click", showStory);
text.addEventListener("scroll", () => requestAnimationFrame(followScroll));
// A wheel turned anywhere on the page scrolls the Story.
window.addEventListener("wheel", (event) => {
  if (!text.contains(event.target)) text.scrollBy(0, event.deltaY);
});
window.addEventListener("resize", showStory);
// Fonts change every line's length; show the Story once they load.
document.fonts.ready.then(showStory);
text.focus();
