/** The read page: a long Story that unrolls as it is read. */

const PLACE_KEY = "lucencies-mockup-place";
const KEPT_BRANCHES = 3;
const LOAD_AHEAD = 600;

const text = document.querySelector("#text");
const contents = document.querySelector("#contents");

const branches = OUTLINE.map(([name], number) => ({ name, number }));
const leaves = OUTLINE.flatMap(([, names], branch) => names.map((name) => ({ name, branch }))).map(
  (leaf, number) => ({ ...leaf, number }),
);
const paragraphs = leaves.flatMap((leaf) =>
  paragraphsFor(leaf.number).map((words) => ({
    words,
    branch: leaf.branch,
    leaf: leaf.number,
    count: words.split(/\s+/).length,
  })),
);
// Number each paragraph and count the words before it.
paragraphs.forEach((paragraph, index) => {
  const earlier = paragraphs[index - 1];
  paragraph.index = index;
  paragraph.before = earlier === undefined ? 0 : earlier.before + earlier.count;
});
const wordCount = paragraphs.at(-1).before + paragraphs.at(-1).count;

const savedIndex = () => Number(localStorage.getItem(PLACE_KEY) ?? 0);
const firstIndexOf = (number) => paragraphs.find((paragraph) => paragraph.branch === number).index;
const shownParagraphs = () => [...text.querySelectorAll("p[data-index]")];
const sections = () => [...text.querySelectorAll("section")];
const topOf = (element) => element.getBoundingClientRect().top;
const bottomOf = (element) => element.getBoundingClientRect().bottom;
const bar = document.querySelector("nav");
const story = document.querySelector(".story");
// Reading starts a gap below the stuck top bar.
const readingLine = () =>
  parseFloat(getComputedStyle(bar).top) + bar.offsetHeight + parseFloat(getComputedStyle(story.parentElement).rowGap);

/** One Leaf as a heading and its paragraphs. */
function leafMarkup(leaf) {
  const body = paragraphs.filter((paragraph) => paragraph.leaf === leaf.number).map(({ index, words }) => `<p data-index="${index}">${words}</p>`);
  return `<h3>${leaf.name}</h3>${body.join("")}`;
}

/** One top-level Branch, ready to place in the text. */
function sectionFor(branch) {
  const section = document.createElement("section");
  section.dataset.branch = branch.number;
  const inBranch = leaves.filter((leaf) => leaf.branch === branch.number);
  const body = inBranch.map(leafMarkup).join('<p class="rest" aria-hidden="true">* * *</p>');
  const end = branch.number === branches.length - 1 ? '<p class="end">The end</p>' : "";
  section.innerHTML = `<h2>${branch.name}</h2>${body}${end}`;
  return section;
}

/*============================================
  THE PLACE: saved in the browser, shown as a percentage
  ============================================*/

/** Mark the Branch being read in Contents. */
function markBranch(number) {
  contents.querySelectorAll("a").forEach((link, place) => {
    if (place === number) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

/** Save the place reached and show how much is read. */
function mark(first, read) {
  localStorage.setItem(PLACE_KEY, first.dataset.index);
  const last = paragraphs[(read ?? first).dataset.index];
  const wordsRead = read === undefined ? last.before : last.before + last.count;
  const share = Math.round((100 * wordsRead) / wordCount);
  document.querySelector("#percent").textContent = `${share}%`;
  document.querySelector("#meter").style.width = `${share}%`;
  markBranch(paragraphs[first.dataset.index].branch);
}

/** Work out the place from where the page is scrolled. */
function readScroll() {
  const shown = shownParagraphs();
  const first = shown.find((paragraph) => bottomOf(paragraph) > readingLine()) ?? shown.at(-1);
  const read = shown.filter((paragraph) => bottomOf(paragraph) <= window.innerHeight).at(-1);
  mark(first, read);
}

/** Fade the Story out where it passes under the top bar. */
function fadeUnderBar() {
  story.style.setProperty("--under", `${bottomOf(bar) - topOf(story)}px`);
}

/** Bring a paragraph under the top bar, or its Branch's heading. */
function scrollToParagraph(index) {
  const { branch } = paragraphs[index];
  const isBranchStart = index === firstIndexOf(branch);
  const target = isBranchStart ? text.querySelector("section") : text.querySelector(`p[data-index="${index}"]`);
  // The Story's first Branch opens at the page's top, under the title.
  if (isBranchStart && branch === 0) window.scrollTo(0, 0);
  else window.scrollBy(0, topOf(target) - readingLine());
}

/*============================================
  THE UNROLLING: Branches arrive when reached; three are kept
  ============================================*/

/** Change the text without moving the words in view. */
function keepingPlace(change) {
  const anchor = shownParagraphs().find((paragraph) => bottomOf(paragraph) > 0);
  const before = topOf(anchor);
  change();
  window.scrollBy(0, topOf(anchor) - before);
}

/** Add the next Branch below, and drop the one furthest above. */
function unrollDown() {
  const number = Number(sections().at(-1).dataset.branch) + 1;
  if (number >= branches.length) return;
  keepingPlace(() => {
    text.append(sectionFor(branches[number]));
    if (sections().length > KEPT_BRANCHES) sections()[0].remove();
  });
}

/** Add the Branch before above, and drop the one furthest below. */
function unrollUp() {
  const number = Number(sections()[0].dataset.branch) - 1;
  if (number < 0) return;
  keepingPlace(() => {
    text.prepend(sectionFor(branches[number]));
    if (sections().length > KEPT_BRANCHES) sections().at(-1).remove();
  });
}

/** Add a Branch wherever the shown text is about to run out. */
function unroll() {
  if (bottomOf(sections().at(-1)) - window.innerHeight < LOAD_AHEAD) unrollDown();
  if (readingLine() - topOf(sections()[0]) < LOAD_AHEAD) unrollUp();
}

/** Open at the saved Branch; more arrives on scrolling. */
function unrollFrom(index) {
  text.replaceChildren(sectionFor(branches[paragraphs[index].branch]));
  scrollToParagraph(index);
  unroll();
}

/** After a scroll, fetch what is needed and note the place. */
function followScroll() {
  if (page.dataset.state !== "reading") return;
  unroll();
  readScroll();
  fadeUnderBar();
}

/*============================================
  THE PAGE: Contents, then the buttons
  ============================================*/

/** A Branch's line in Contents; a number when names are hidden. */
function contentsLine(branch) {
  const item = document.createElement("li");
  const name = page.dataset.headings === "on" ? branch.name : `Part ${branch.number + 1}`;
  item.innerHTML = `<a href="#">${name}</a>`;
  item.firstChild.addEventListener("click", (event) => {
    event.preventDefault();
    jumpTo(firstIndexOf(branch.number));
  });
  return item;
}

/** Show the Story at the saved place. */
function showStory() {
  if (page.dataset.state !== "reading") return;
  contents.replaceChildren(...branches.map(contentsLine));
  unrollFrom(savedIndex());
  readScroll();
  fadeUnderBar();
}

/** Jump to a paragraph and show the Story from there. */
function jumpTo(index) {
  localStorage.setItem(PLACE_KEY, index);
  delete page.dataset.contents;
  showStory();
}

// The Contents button opens and closes its panel.
document.querySelector("#contents-button").addEventListener("click", () => {
  if (page.dataset.contents === "open") delete page.dataset.contents;
  else page.dataset.contents = "open";
});
document.querySelector("#headings").addEventListener("click", () => {
  page.dataset.headings = page.dataset.headings === "on" ? "off" : "on";
  showStory();
});
document.querySelector("#forget").addEventListener("click", () => jumpTo(0));
document.querySelector("#live").addEventListener("click", () => {
  showState("reading");
  showStory();
});
window.addEventListener("scroll", () => requestAnimationFrame(followScroll));
window.addEventListener("resize", showStory);
// Fonts change every line's length; show the Story once they load.
document.fonts.ready.then(showStory);
