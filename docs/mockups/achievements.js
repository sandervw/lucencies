/** The Achievements page: every category, its awards, and the dark slots. */

const HIDDEN_COUNT = 14;

// Each award: badge, name, what earns it, tier, and the date earned.
const CATEGORIES = [
  {
    name: "Writing time",
    note: "Because nothing is more precious than time.",
    total: "3 hours 12 minutes",
    none: "No time yet",
    awards: [
      ["moment", "Moment", "1 minute of Writing time", "Common", "November 28, 2026"],
      ["sitting", "Sitting", "10 minutes of Writing time", "Common", "November 28, 2026"],
      ["hour-well-spent", "Hour well spent", "1 hour of Writing time", "Uncommon", "December 1, 2026"],
      ["working-day", "Working day", "10 hours of Writing time", "Uncommon", ""],
      ["season", "Season", "100 hours of Writing time", "Rare", ""],
      ["vocation", "Vocation", "1,000 hours of Writing time", "Legendary", ""],
      ["settled-in", "Settled in", "1 hour in one Story", "Uncommon", "December 4, 2026"],
      ["devoted", "Devoted", "25 hours in one Story", "Rare", ""],
    ],
  },
  {
    name: "Reading time",
    total: "24 minutes",
    none: "No time yet",
    awards: [
      ["glance", "Glance", "1 minute of Reading time", "Common", "December 2, 2026"],
      ["chapter", "Chapter", "10 minutes of Reading time", "Common", "December 5, 2026"],
      ["evening-in", "Evening in", "1 hour of Reading time", "Uncommon", ""],
      ["bookworm", "Bookworm", "10 hours of Reading time", "Rare", ""],
      ["librarian", "Librarian", "100 hours of Reading time", "Legendary", ""],
    ],
  },
  {
    name: "Words",
    total: "4,318 words typed",
    none: "No words typed yet",
    awards: [
      ["first-word", "First word", "Type 1 word", "Common", "November 28, 2026"],
      ["first-line", "First line", "Type 10 words", "Common", "November 28, 2026"],
      ["paragraph", "Paragraph", "Type 100 words", "Common", "November 28, 2026"],
      ["scene", "Scene", "Type 1,000 words", "Uncommon", "November 30, 2026"],
      ["short-story", "Short story", "Type 10,000 words", "Uncommon", ""],
      ["novelist", "Novelist", "Type 100,000 words", "Rare", ""],
      ["author", "Author", "Type 1,000,000 words", "Legendary", ""],
      ["under-way", "Under way", "Type 1,000 words in one Story", "Uncommon", "December 3, 2026"],
      ["long-haul", "Long haul", "Type 50,000 words in one Story", "Rare", ""],
    ],
  },
  {
    name: "Stories",
    total: "3 started, 1 published",
    none: "None started yet",
    awards: [
      ["once-upon-a-time", "Once upon a time", "Start 1 Story", "Common", "November 28, 2026"],
      ["full-desk", "Full desk", "Start 10 Stories", "Uncommon", ""],
      ["prolific", "Prolific", "Start 50 Stories", "Rare", ""],
      ["out-in-the-world", "Out in the world", "Publish 1 Story", "Common", "December 7, 2026"],
      ["small-press", "Small press", "Publish 5 different Stories", "Uncommon", ""],
      ["back-catalogue", "Back catalogue", "Publish 25 different Stories", "Rare", ""],
    ],
  },
  {
    name: "Templates",
    total: "2 created, 4 used, none shared",
    none: "None created yet",
    awards: [
      ["blueprint", "Blueprint", "Create 1 Template", "Common", "November 29, 2026"],
      ["toolbox", "Toolbox", "Create 10 Templates", "Uncommon", ""],
      ["by-the-book", "By the book", "Start or add from a Template once", "Common", "November 29, 2026"],
      ["creature-of-habit", "Creature of habit", "Start or add from a Template 25 times", "Uncommon", ""],
      ["pass-it-on", "Pass it on", "Share 1 Template", "Common", ""],
    ],
  },
  {
    name: "Social",
    total: "2 likes given, 1 received",
    none: "No likes yet",
    awards: [
      ["kind-word", "Kind word", "Give 1 like", "Common", "December 5, 2026"],
      ["generous", "Generous", "Give 25 likes", "Uncommon", ""],
      ["patron", "Patron", "Give 100 likes", "Rare", ""],
      ["first-reader", "First reader", "Receive 1 like", "Common", "December 7, 2026"],
      ["following", "Following", "Receive 25 likes", "Rare", ""],
      ["beloved", "Beloved", "Receive 250 likes", "Legendary", ""],
      ["borrowed", "Borrowed", "Another Writer copies a Template of yours", "Uncommon", ""],
      ["standard-issue", "Standard issue", "Other Writers copy your Templates 25 times", "Rare", ""],
    ],
  },
];

// The mockup's stand-in for a hidden achievement a Writer has found.
const FOUND = ["test-secret", "Example secret", "What earned it shows here, once it is yours.", "Rare", "December 6, 2026"];

/** An achievement's badge, in its hexagon. */
function badgeMarkup(badge) {
  return `<span class="hex"><svg class="badge" aria-hidden="true"><use href="badges.svg#${badge}" /></svg></span>`;
}

/** One award: its badge, name, rule, tier, and date. */
function awardMarkup([badge, name, rule, tier, earned]) {
  const tierClass = `tier-${tier.toLowerCase()}`;
  const dated = earned === "" ? "" : `<span data-show="some"> · Earned ${earned}</span>`;
  return `<li class="award ${earned === "" ? "" : "won"}">${badgeMarkup(badge)}
    <div><h3>${name}</h3><p>${rule}</p><p class="muted"><span class="${tierClass}">${tier}</span>${dated}</p></div></li>`;
}

/** One category's card: its total, its note, and its awards. */
function categoryMarkup({ name, note, total, none, awards }) {
  const noteLine = note === undefined ? "" : `<p class="muted wrap-text">${note}</p>`;
  return `<section class="panel stack" aria-label="${name}">
    <div class="row wrap"><h2 class="title grow">${name}</h2>
      <span class="muted" data-show="some">${total}</span><span class="muted" data-show="new">${none}</span></div>
    ${noteLine}<ul class="awards">${awards.map(awardMarkup).join("")}</ul></section>`;
}

/** The hidden achievements: found ones, then a dark slot each. */
function hiddenMarkup() {
  const dark = '<li class="dark" aria-label="Hidden achievement">?</li>';
  return `<section class="panel stack" aria-label="Hidden">
    <div class="row wrap"><h2 class="title grow">Hidden</h2>
      <span class="muted" data-show="some">1 of ${HIDDEN_COUNT} found</span><span class="muted" data-show="new">None of ${HIDDEN_COUNT} found</span></div>
    <ul class="awards" data-show="some">${awardMarkup(FOUND)}</ul>
    <ul class="darks" data-show="some">${dark.repeat(HIDDEN_COUNT - 1)}</ul>
    <ul class="darks" data-show="new">${dark.repeat(HIDDEN_COUNT)}</ul></section>`;
}

document.querySelector("#categories").innerHTML = CATEGORIES.map(categoryMarkup).join("") + hiddenMarkup();
