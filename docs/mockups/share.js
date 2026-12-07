/** Mockup states: each switch shows the parts named for it. */

const shown = document.documentElement;

/** Show only the parts whose list names this state. */
function showState(state) {
  shown.dataset.state = state;
  document.querySelectorAll("[data-show]").forEach((part) => {
    part.hidden = !part.dataset.show.split(" ").includes(state);
  });
}

document.querySelectorAll("[data-state-pick]").forEach((button) => {
  button.addEventListener("click", () => showState(button.dataset.statePick));
});

showState(new URLSearchParams(location.search).get("state") ?? document.body.dataset.start);
