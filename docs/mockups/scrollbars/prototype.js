// Fewer scrollbars (#72): lays a direction over a captured app page.
import { drawCutouts } from "/src/web/frame/cutouts.ts";

const page = document.documentElement;
const root = document.getElementById("root");
const pristine = root.innerHTML;
const PAGES = [
  ["stories.html", "Stories list"],
  ["branch.html", "Branch in focus"],
  ["leaf.html", "Leaf in focus"],
];
const DIRECTIONS = [
  ["today", "Today"],
  ["a", "A · “…” + fade"],
  ["b", "B · Fade + more"],
];
const state = {
  direction: localStorage.getItem("trial-direction") ?? "a",
  field: localStorage.getItem("trial-field") ?? "off",
};

function lineHeight(box) {
  return parseFloat(getComputedStyle(box).lineHeight);
}

function openBox(box, more) {
  box.classList.add("open");
  box.classList.remove("cut");
  box.style.removeProperty("max-height");
  box.style.removeProperty("height");
  more?.remove();
}

// Paragraph gaps break the line grid; end on the last whole line.
function endOnWholeLine(box) {
  box.style.removeProperty("max-height");
  box.style.removeProperty("height");
  const { top, bottom } = box.getBoundingClientRect();
  const half = lineHeight(box) / 2;
  const range = document.createRange();
  range.selectNodeContents(box);
  const lines = [...range.getClientRects()].filter((rect) => rect.height < half * 2);
  const ends = lines.map((rect) => (rect.top + rect.bottom) / 2 + half).filter((end) => end <= bottom + 0.5);
  const shown = Math.max(...ends) - top;
  box.style.maxHeight = `${shown}px`;
  if (box.classList.contains("fill")) box.style.height = `${shown}px`;
}

// Measured again once the page is still: uncut a box that fits.
function settle(box) {
  box.classList.remove("cut");
  box.style.removeProperty("max-height");
  box.style.removeProperty("height");
  const more = box.nextElementSibling?.classList.contains("more") ? box.nextElementSibling : undefined;
  if (box.scrollHeight <= box.clientHeight + 1) {
    more?.remove();
    return;
  }
  box.classList.add("cut");
  endOnWholeLine(box);
}

// Cut a text box at so many lines; "…" opens it.
function clamp(box, lines) {
  box.parentElement.classList.add("clamp-wrap");
  box.classList.add("clamped");
  box.style.setProperty("--lines", lines);
  if (box.scrollHeight <= box.clientHeight + 1) return undefined;
  box.classList.add("cut");
  const more = document.createElement("button");
  more.type = "button";
  more.className = "more";
  more.textContent = state.direction === "a" ? "…" : "more";
  more.setAttribute("aria-label", `Show all of ${box.getAttribute("aria-label")}`);
  more.addEventListener("click", (event) => {
    event.stopPropagation();
    openBox(box, more);
  });
  box.after(more);
  return more;
}

function editable(box, lines) {
  const more = clamp(box, lines);
  box.addEventListener("focus", () => openBox(box, more));
}

function toast(text) {
  const note = document.querySelector(".switcher .note");
  note.textContent = text;
}

function trialShelf() {
  const list = document.querySelector('[aria-label="Shelf"]');
  if (list === null) return;
  list.classList.add("shelf-list", "hover-scroll");
  const items = [...list.children];
  for (const item of items) {
    const box = item.querySelector(".text-box");
    const link = item.querySelector("a.link");
    box.setAttribute("contenteditable", "false");
    box.classList.add("shelf-text");
    clamp(box, 2);
    box.addEventListener("click", () => {
      if (box.classList.contains("cut")) return;
      toast(`Opens “${link.textContent}” to edit (its Template page).`);
    });
  }
}

// Three Template cards show; the fourth fades out.
function fadeShelf() {
  const list = document.querySelector(".shelf-list");
  if (list === null) return;
  const items = [...list.children];
  const fourth = items[3];
  if (fourth === undefined) return;
  const shown = fourth.offsetTop - items[0].offsetTop + fourth.offsetHeight * 0.6;
  list.style.maxHeight = `${shown}px`;
  list.style.setProperty("--fade", `${fourth.offsetHeight * 0.6}px`);
  const fade = () => list.classList.toggle("fading", list.scrollTop + list.clientHeight < list.scrollHeight - 2);
  list.addEventListener("scroll", fade);
  fade();
}

// A Leaf's box fills the column down to the screen's foot.
function fillLeaf(main, section, box) {
  box.parentElement.classList.add("clamp-wrap");
  box.classList.add("clamped");
  const around = section.offsetHeight - box.offsetHeight;
  const room = main.parentElement.clientHeight - around - parseFloat(getComputedStyle(box).paddingTop) * 2 - 24;
  const lines = Math.max(3, Math.floor(room / lineHeight(box)));
  box.classList.add("fill");
  const more = clamp(box, lines);
  box.addEventListener("focus", () => openBox(box, more));
}

function trialCentre() {
  const main = document.querySelector("main.page");
  main.classList.add("hover-scroll");
  const section = main.querySelector(":scope > section.card");
  if (section === null) {
    main.querySelectorAll(".text-box").forEach((box) => editable(box, 3));
    return;
  }
  const focused = section.querySelector(":scope > div > .text-box");
  const children = section.querySelectorAll('[aria-label^="Under"] .text-box');
  if (children.length === 0) fillLeaf(main, section, focused);
  else editable(focused, 6);
  children.forEach((box) => editable(box, 3));
}

function apply() {
  root.innerHTML = pristine;
  page.classList.toggle("trial", state.direction !== "today");
  page.dataset.direction = state.direction;
  page.dataset.shelfField = state.field;
  localStorage.setItem("trial-direction", state.direction);
  localStorage.setItem("trial-field", state.field);
  drawSwitcher();
  if (state.direction === "today") return;
  // Clamps measure the laid-out page, so wait for fonts and a frame.
  document.fonts.ready.then(() => requestAnimationFrame(() => {
    trialShelf();
    trialCentre();
    setTimeout(() => {
      document.querySelectorAll(".clamped:not(.open)").forEach(settle);
      fadeShelf();
    }, 300);
  }));
}

function drawSwitcher() {
  const here = location.pathname.split("/").pop();
  const bar = document.querySelector(".switcher");
  const button = ([value, label], key) =>
    `<button type="button" data-${key}="${value}" aria-pressed="${state[key] === value}">${label}</button>`;
  bar.innerHTML = [
    ...PAGES.map(([file, label]) => `<a href="${file}"${file === here ? ' aria-current="page"' : ""}>${label}</a>`),
    '<span class="gap"></span>',
    ...DIRECTIONS.map((entry) => button(entry, "direction")),
    '<span class="gap"></span>',
    button(["on", "Shelf text on grey"], "field"),
    button(["off", "Shelf text on card"], "field"),
    '<span class="note"></span>',
  ].join("");
  bar.querySelectorAll("button").forEach((each) =>
    each.addEventListener("click", () => {
      if (each.dataset.direction) state.direction = each.dataset.direction;
      if (each.dataset.field) state.field = each.dataset.field;
      apply();
    }),
  );
}

drawCutouts();
apply();
