/** Mockup states: the theme, and what the writer is carrying. */

const page = document.documentElement;
const asked = new URLSearchParams(location.search);

page.dataset.theme = asked.get("theme") ?? "light";
if (asked.has("carry")) page.dataset.carry = asked.get("carry");
// A page shown inside phone.html hides its own switches.
if (asked.has("bare")) page.dataset.bare = "";

// The sun or moon switches theme.
document.querySelector("#theme").addEventListener("click", () => {
  page.dataset.theme = page.dataset.theme === "light" ? "dark" : "light";
});

// Each switch picks up a card, or puts it back.
document.querySelectorAll("[data-pick]").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.pick === "") delete page.dataset.carry;
    else page.dataset.carry = button.dataset.pick;
  });
});
