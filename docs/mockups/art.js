/** Mockup switches for the badge art, likes, and the like count. */

const mockup = document.documentElement;
const wanted = new URLSearchParams(location.search);

mockup.dataset.art = wanted.get("art") ?? "painted";
mockup.dataset.like = wanted.get("like") ?? "writer";
mockup.dataset.count = wanted.get("count") ?? "on";

// Each switch sets one thing the page reads: art, like, or count.
document.querySelectorAll("[data-set]").forEach((button) => {
  button.addEventListener("click", () => {
    const [key, value] = button.dataset.set.split(":");
    mockup.dataset[key] = value;
  });
});

// The Like button likes, and takes the like back.
document.querySelector("#like")?.addEventListener("click", () => {
  mockup.dataset.like = mockup.dataset.like === "liked" ? "writer" : "liked";
});
