/** Mockup switches for who is reading, and the Like button. */

const reader = document.documentElement;

reader.dataset.like = new URLSearchParams(location.search).get("like") ?? "writer";

// Each switch picks a reader: a Visitor, a Writer, or one who liked.
document.querySelectorAll("[data-set]").forEach((button) => {
  button.addEventListener("click", () => {
    reader.dataset.like = button.dataset.set.split(":")[1];
  });
});

// The Like button likes, and takes the like back.
document.querySelector("#like").addEventListener("click", () => {
  reader.dataset.like = reader.dataset.like === "liked" ? "writer" : "liked";
});
