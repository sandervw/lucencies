/** A Story's badges on the Achievements page. Runs after achievements.js. */

// Two sample Stories and the badges each has earned.
const STORIES = [
  ["Slayer: Official Game Guide", ["seedling", "sapling", "first-light"]],
  ["The Lighthouse", ["seedling", "first-light", "in-the-open", "noticed"]],
];

// Each category's Story badges: badge, name, and what earns it.
const STORY_BADGES = {
  "Writing time": [
    ["first-light", "First light", "1 hour in a Story"],
    ["full-day", "Full day", "10 hours in a Story"],
    ["long-season", "Long season", "100 hours in a Story"],
  ],
  Words: [
    ["seedling", "Seedling", "Type 100 words in a Story"],
    ["sapling", "Sapling", "Type 1,000 words in a Story"],
    ["tree", "Tree", "Type 10,000 words in a Story"],
    ["old-growth", "Old growth", "Type 50,000 words in a Story"],
  ],
  Stories: [["in-the-open", "In the open", "Publish a Story"]],
  Social: [
    ["noticed", "Noticed", "1 like on a Story"],
    ["liked", "Liked", "10 likes on a Story"],
    ["loved", "Loved", "100 likes on a Story"],
  ],
};

const countOf = (badge) => STORIES.filter(([, badges]) => badges.includes(badge)).length;

/** A Story badge as an award, with how many Stories hold it. */
function storyAwardMarkup([badge, name, rule]) {
  const count = countOf(badge);
  const last = count === 0 ? "" : `<p class="muted">${count === 1 ? "1 Story" : `${count} Stories`}</p>`;
  return `<li class="award ${count === 0 ? "" : "won"}"><span class="hex"><svg class="badge" aria-hidden="true"><use href="badges.svg#${badge}" /></svg></span>
    <div><h3>${name}</h3><p>${rule}</p>${last}</div></li>`;
}

// An ink line, like the boxes' border, between account and Story achievements.
const INK = "M6 5.6C120 3.8 260 4.4 400 4.2S700 3.4 860 4 980 4.4 994 4.6Q1000 6 994 7.6C870 8.4 720 8 560 8.3S240 8.8 120 8.2 20 8 6 8Q0 6.8 6 5.6Z";
const DIVIDER = `<li class="divider"><svg viewBox="0 0 1000 12" preserveAspectRatio="none" aria-hidden="true"><path d="${INK}" /></svg></li>`;

Object.entries(STORY_BADGES).forEach(([category, badges]) => {
  const awards = document.querySelector(`section[aria-label="${category}"] .awards`);
  awards.insertAdjacentHTML("beforeend", DIVIDER + badges.map(storyAwardMarkup).join(""));
});

// Earned dates show on this page too.
document.querySelectorAll('[data-show="some"]').forEach((part) => {
  part.dataset.show = "page";
});
