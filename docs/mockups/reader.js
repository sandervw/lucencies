/** The reader's page: three ways to show a long Story. */

const PLACE_KEY = "lucencies-mockup-place";
const KEPT_CHAPTERS = 3;
const PAGE_GAP = 48;
const LOAD_AHEAD = "600px";

const reader = document.documentElement;
const text = document.querySelector("#text");
const where = document.querySelector("#where");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const contents = document.querySelector("#contents");
const topMark = document.createElement("div");
const bottomMark = document.createElement("div");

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

reader.dataset.mode = new URLSearchParams(location.search).get("mode") ?? "chapters";
const mode = () => reader.dataset.mode;
// The text box holds the chapter, page, and page count shown.
const shownNumber = (name) => Number(text.dataset[name]);

const savedIndex = () => Number(localStorage.getItem(PLACE_KEY) ?? 0);
const firstIndexOf = (number) => paragraphs.find((paragraph) => paragraph.chapter === number).index;
const shownParagraphs = () => [...text.querySelectorAll("p[data-index]")];
const elementOf = (index) => text.querySelector(`p[data-index="${index}"]`);
const readingLine = () => document.querySelector("nav").getBoundingClientRect().bottom + 12;

/** One scene as headings and paragraphs. */
function sceneMarkup(scene) {
  const body = paragraphs.filter((paragraph) => paragraph.scene === scene.number).map(({ index, words }) => `<p data-index="${index}">${words}</p>`);
  return `<h3>${scene.name}</h3>${body.join("")}`;
}

/** One chapter, ready to place on the page. */
function sectionFor(chapter) {
  const section = document.createElement("section");
  section.dataset.chapter = chapter.number;
  const inChapter = scenes.filter((scene) => scene.chapter === chapter.number);
  const body = inChapter.map(sceneMarkup).join('<p class="rest" aria-hidden="true">* * *</p>');
  const end = chapter.number === chapters.length - 1 ? '<p class="end">The end</p>' : "";
  section.innerHTML = `<h2>${chapter.name}</h2>${body}${end}`;
  return section;
}

/** Save the reader's place and show how much is read. */
function mark(first, read) {
  localStorage.setItem(PLACE_KEY, first.dataset.index);
  const last = paragraphs[(read ?? first).dataset.index];
  const wordsRead = read === undefined ? last.before : last.before + last.count;
  const share = Math.round((100 * wordsRead) / wordTotal);
  document.querySelector("#percent").textContent = `${share}%`;
  document.querySelector("#meter").style.width = `${share}%`;
}

/** Bring a paragraph under the top bar, or its chapter's heading. */
function scrollToParagraph(index) {
  const isChapterStart = paragraphs[index].index === firstIndexOf(paragraphs[index].chapter);
  const target = isChapterStart ? text.querySelector(`[data-chapter="${paragraphs[index].chapter}"]`) : elementOf(index);
  const top = target.getBoundingClientRect().top + window.scrollY - readingLine();
  window.scrollTo(0, isChapterStart && paragraphs[index].chapter === 0 ? 0 : top);
}

/** Work out the place from where the page is scrolled. */
function readScroll() {
  if (mode() === "book" || reader.dataset.state !== "reading") return;
  const shown = shownParagraphs();
  const first = shown.find((paragraph) => paragraph.getBoundingClientRect().bottom > readingLine()) ?? shown.at(-1);
  const read = shown.filter((paragraph) => paragraph.getBoundingClientRect().bottom <= window.innerHeight).at(-1);
  mark(first, read);
  if (mode() === "scroll") where.textContent = chapters[paragraphs[first.dataset.index].chapter].name;
}

/*============================================
  A: one chapter a page
  ============================================*/

/** Show one chapter alone, with Back and Next under it. */
function showChapter(number) {
  text.dataset.chapter = number;
  text.replaceChildren(sectionFor(chapters[number]));
  where.textContent = `Chapter ${number + 1} of ${chapters.length}`;
  previous.disabled = number === 0;
  next.disabled = number === chapters.length - 1;
}

/** Open the chapter that holds the reader's place. */
function startChapters(index) {
  showChapter(paragraphs[index].chapter);
  scrollToParagraph(index);
}

/** Step to the chapter before or after, from its top. */
function stepChapter(step) {
  showChapter(shownNumber("chapter") + step);
  scrollToParagraph(firstIndexOf(shownNumber("chapter")));
  readScroll();
}

/*============================================
  B: an unrolling scroll that keeps three chapters
  ============================================*/

/** Change the page without moving the words under the reader's eye. */
function keepingPlace(change) {
  const anchor = shownParagraphs().find((paragraph) => paragraph.getBoundingClientRect().bottom > 0);
  const before = anchor.getBoundingClientRect().top;
  change();
  window.scrollBy(0, anchor.getBoundingClientRect().top - before);
}

const sections = () => [...text.querySelectorAll("section")];

/** Add the next chapter below, and drop the one furthest above. */
function unrollDown() {
  const number = Number(sections().at(-1).dataset.chapter) + 1;
  if (number >= chapters.length) return;
  keepingPlace(() => {
    bottomMark.before(sectionFor(chapters[number]));
    if (sections().length > KEPT_CHAPTERS) sections()[0].remove();
  });
}

/** Add the chapter before above, and drop the one furthest below. */
function unrollUp() {
  const number = Number(sections()[0].dataset.chapter) - 1;
  if (number < 0) return;
  keepingPlace(() => {
    topMark.after(sectionFor(chapters[number]));
    if (sections().length > KEPT_CHAPTERS) sections().at(-1).remove();
  });
}

const unroller = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || mode() !== "scroll") continue;
      if (entry.target === bottomMark) unrollDown();
      else unrollUp();
    }
  },
  { rootMargin: LOAD_AHEAD },
);

/** Open at the reader's chapter; more arrives as they scroll. */
function startScroll(index) {
  unroller.disconnect();
  text.replaceChildren(topMark, sectionFor(chapters[paragraphs[index].chapter]), bottomMark);
  scrollToParagraph(index);
  unroller.observe(topMark);
  unroller.observe(bottomMark);
}

/*============================================
  C: book pages, one screen at a time
  ============================================*/

const pageWidth = () => text.clientWidth + PAGE_GAP;
const pageOf = (paragraph) => Math.floor(paragraph.offsetLeft / pageWidth());

/** Lay one chapter out as screen-sized pages. */
function layOutBook(number) {
  text.dataset.chapter = number;
  const pages = document.createElement("div");
  pages.className = "pages";
  pages.style.columnWidth = `${text.clientWidth}px`;
  pages.append(sectionFor(chapters[number]));
  text.replaceChildren(pages);
  text.dataset.pages = Math.max(1, Math.round((pages.scrollWidth + PAGE_GAP) / pageWidth()));
}

/** Slide to one page and record what is on it. */
function turnTo(pageNumber) {
  text.dataset.page = pageNumber;
  const chapter = shownNumber("chapter");
  const pageCount = shownNumber("pages");
  text.firstElementChild.style.transform = `translateX(${-pageNumber * pageWidth()}px)`;
  where.textContent = `${chapters[chapter].name}, page ${pageNumber + 1} of ${pageCount}`;
  previous.disabled = pageNumber === 0 && chapter === 0;
  next.disabled = pageNumber === pageCount - 1 && chapter === chapters.length - 1;
  const read = shownParagraphs().filter((paragraph) => pageOf(paragraph) <= pageNumber);
  const first = shownParagraphs().find((paragraph) => pageOf(paragraph) === pageNumber);
  mark(first ?? read.at(-1) ?? shownParagraphs()[0], read.at(-1));
}

/** Open the page that holds the reader's place. */
function startBook(index) {
  window.scrollTo(0, 0);
  layOutBook(paragraphs[index].chapter);
  turnTo(pageOf(elementOf(index)));
}

/** Turn one page on or back, crossing into the next chapter. */
function turnPage(step) {
  const target = shownNumber("page") + step;
  if (target >= 0 && target < shownNumber("pages")) return turnTo(target);
  const chapter = shownNumber("chapter") + step;
  if (chapter < 0 || chapter >= chapters.length) return undefined;
  layOutBook(chapter);
  return turnTo(step > 0 ? 0 : shownNumber("pages") - 1);
}

/*============================================
  THE PAGE: pick a way, then wire the buttons
  ============================================*/

const STARTS = { chapters: startChapters, scroll: startScroll, book: startBook };

/** Show the Story at the saved place, in the chosen way. */
function showStory() {
  STARTS[mode()](savedIndex());
  readScroll();
}

/** Go on or back by a page or a chapter. */
function step(direction) {
  if (mode() === "book") turnPage(direction);
  else if (mode() === "chapters") stepChapter(direction);
}

/** Jump to a paragraph and show the Story from there. */
function jumpTo(index) {
  localStorage.setItem(PLACE_KEY, index);
  contents.hidden = true;
  showStory();
}

chapters.forEach((chapter) => {
  const item = document.createElement("li");
  item.innerHTML = `<a href="#">${chapter.name}</a>`;
  item.firstChild.addEventListener("click", (event) => {
    event.preventDefault();
    jumpTo(firstIndexOf(chapter.number));
  });
  contents.append(item);
});

previous.addEventListener("click", () => step(-1));
next.addEventListener("click", () => step(1));
document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight") step(1);
  if (event.key === "ArrowLeft") step(-1);
});
document.querySelector("#contents-button").addEventListener("click", () => {
  contents.hidden = !contents.hidden;
});
document.querySelector("#headings").addEventListener("click", () => {
  reader.dataset.headings = reader.dataset.headings === "on" ? "off" : "on";
  showStory();
});
document.querySelector("#forget").addEventListener("click", () => jumpTo(0));
document.querySelectorAll("[data-mode-pick]").forEach((button) => {
  button.addEventListener("click", () => {
    reader.dataset.mode = button.dataset.modePick;
    showStory();
  });
});
window.addEventListener("scroll", () => requestAnimationFrame(readScroll));
window.addEventListener("resize", showStory);
// Fonts change every line's length; lay the Story out once they load.
document.fonts.ready.then(showStory);
