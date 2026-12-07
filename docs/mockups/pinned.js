/** The pinned top bar: a card fades out passing under it. */

const pinned = document.querySelector("nav.pinned");
const cards = document.querySelectorAll(".reading main");

/** Tell each card how far the top bar reaches down it. */
function fadeUnderBar() {
  const edge = pinned.getBoundingClientRect().bottom;
  cards.forEach((card) => {
    card.style.setProperty("--under", `${edge - card.getBoundingClientRect().top}px`);
  });
}

window.addEventListener("scroll", fadeUnderBar);
// A card that changes size has moved under the bar, or out.
new ResizeObserver(fadeUnderBar).observe(pinned.parentElement);
