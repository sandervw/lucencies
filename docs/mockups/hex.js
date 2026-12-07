/** Hand-cut hexagon frames: each achievement's badge sits in one. */

const HEX_SIZE = 100;
const HEX_LINE = 5;
const HEX_ROUNDING = 9;

/** List a hexagon's six corners, point up, each a little astray. */
function hexCorners(random, inset) {
  const middle = HEX_SIZE / 2;
  return [0, 1, 2, 3, 4, 5].map((corner) => {
    const angle = ((60 * corner - 90 + random() * 5 - 2.5) * Math.PI) / 180;
    const reach = middle - inset - random() * 3.5;
    return [middle + reach * Math.cos(angle), middle + reach * Math.sin(angle)];
  });
}

/** Step from one corner a short way toward another. */
function stepToward([fromX, fromY], [toX, toY]) {
  const share = HEX_ROUNDING / Math.hypot(toX - fromX, toY - fromY);
  return [fromX + (toX - fromX) * share, fromY + (toY - fromY) * share];
}

/** Join the corners into one closed path, each corner rounded. */
function hexPath(corners) {
  const turns = corners.map((corner, index) => {
    const enter = stepToward(corner, corners[(index + 5) % 6]);
    const leave = stepToward(corner, corners[(index + 1) % 6]);
    return `${index === 0 ? "M" : "L"}${enter} Q${corner} ${leave}`;
  });
  return `${turns.join(" ")}Z`;
}

/** Draw one frame behind its badge. */
function frame(holder) {
  const random = randomFrom(Math.floor(Math.random() * 4294967296));
  // Two unlike outlines leave an ink line of uneven weight.
  const line = hexPath(hexCorners(random, 1));
  const fill = hexPath(hexCorners(random, 1 + HEX_LINE));
  const drawing = `<svg class="hex-frame" viewBox="0 0 ${HEX_SIZE} ${HEX_SIZE}" aria-hidden="true"><path class="line" d="${line}" /><path class="fill" d="${fill}" /></svg>`;
  holder.insertAdjacentHTML("afterbegin", drawing);
}

document.querySelectorAll(".hex").forEach(frame);
