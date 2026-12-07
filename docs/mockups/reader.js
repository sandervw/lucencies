/** The reader's page: a long Story that unrolls as it is read. */

const PLACE_KEY = "lucencies-mockup-place";
const KEPT_BRANCHES = 3;
const LOAD_AHEAD = 600;

const reader = document.documentElement;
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
// The text fades at its box's edges; reading starts below the fade.
const fade = () => parseFloat(getComputedStyle(text).paddingTop);

/** One Leaf as a heading and its paragraphs. */
function leafMarkup(leaf) {
  const body = paragraphs.filter((paragraph) => paragraph.leaf === leaf.number).map(({ index, words }) => `<p data-index="${index}">${words}</p>`);
  return `<h3>${leaf.name}</h3>${body.join("")}`;
}

/** One top-level Branch, ready to place in the text box. */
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

/** Save the reader's place and show how much is read. */
function mark(first, read) {
  localStorage.setItem(PLACE_KEY, first.dataset.index);
  const last = paragraphs[(read ?? first).dataset.index];
  const wordsRead = read === undefined ? last.before : last.before + last.count;
  const share = Math.round((100 * wordsRead) / wordCount);
  document.querySelector("#percent").textContent = `${share}%`;
  document.querySelector("#meter").style.width = `${share}%`;
  markBranch(paragraphs[first.dataset.index].branch);
}

/** Work out the place from where the text is scrolled. */
function readScroll() {
  const shown = shownParagraphs();
  const first = shown.find((paragraph) => bottomOf(paragraph) > topOf(text) + fade()) ?? shown.at(-1);
  const read = shown.filter((paragraph) => bottomOf(paragraph) <= bottomOf(text)).at(-1);
  mark(first, read);
}

/** Bring a paragraph to the top, or its Branch's heading. */
function scrollToParagraph(index) {
  const { branch } = paragraphs[index];
  const isBranchStart = index === firstIndexOf(branch);
  const target = isBranchStart ? text.querySelector("section") : text.querySelector(`p[data-index="${index}"]`);
  text.scrollTop += topOf(target) - topOf(text) - fade();
}

/*============================================
  THE UNROLLING: Branches arrive when reached; three are kept
  ============================================*/

/** Change the text without moving the words under the reader's eye. */
function keepingPlace(change) {
  const anchor = shownParagraphs().find((paragraph) => bottomOf(paragraph) > topOf(text));
  const before = topOf(anchor);
  change();
  text.scrollTop += topOf(anchor) - before;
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
  if (bottomOf(sections().at(-1)) - bottomOf(text) < LOAD_AHEAD) unrollDown();
  if (topOf(text) - topOf(sections()[0]) < LOAD_AHEAD) unrollUp();
}

/** Open at the reader's Branch; more arrives as they scroll. */
function unrollFrom(index) {
  text.replaceChildren(sectionFor(branches[paragraphs[index].branch]));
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

/** A Branch's line in Contents; a number when names are hidden. */
function contentsLine(branch) {
  const item = document.createElement("li");
  const name = reader.dataset.headings === "on" ? branch.name : `Part ${branch.number + 1}`;
  item.innerHTML = `<a href="#">${name}</a>`;
  item.firstChild.addEventListener("click", (event) => {
    event.preventDefault();
    jumpTo(firstIndexOf(branch.number));
  });
  return item;
}

/** Show the Story at the saved place. */
function showStory() {
  if (reader.dataset.state !== "reading") return;
  contents.replaceChildren(...branches.map(contentsLine));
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
