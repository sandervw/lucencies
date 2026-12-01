/** Hand-cut boxes drawn in code: each panel and chip gets an outline. */

const LINE = 4;
const SPACING = 45;
const RIPPLE = 1.6;

/** Make a repeatable random source, so a resized box keeps its shape. */
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Pick each corner's shape, and the bow of the edge after it. */
function cutCorners(random, shortSide) {
  const stray = Math.min(1, shortSide / 110);
  const roundness = () => Math.min(6 + random() * 24, shortSide / 2 - 2);
  return [0, 1, 2, 3].map(() => ({
    radiusX: roundness(),
    radiusY: roundness(),
    strayX: random() * 8 * stray,
    strayY: random() * 8 * stray,
    bow: (random() * 9 - 3) * stray,
    phase: random() * 6,
  }));
}

/** List the corner points round a box, clockwise from the top left. */
function cornerPoints(box, corners, inset, shake) {
  const points = [];
  corners.forEach((corner, index) => {
    const radiusX = Math.max(corner.radiusX - inset, 3);
    const radiusY = Math.max(corner.radiusY - inset, 3);
    const fromLeft = inset + corner.strayX + radiusX;
    const fromTop = inset + corner.strayY + radiusY;
    const centreX = index === 1 || index === 2 ? box.offsetWidth - fromLeft : fromLeft;
    const centreY = index >= 2 ? box.offsetHeight - fromTop : fromTop;
    for (const step of [0, 1, 2, 3]) {
      const angle = ((180 + 90 * index + 30 * step) * Math.PI) / 180;
      points.push([centreX + radiusX * Math.cos(angle) + shake(), centreY + radiusY * Math.sin(angle) + shake()]);
    }
  });
  return points;
}

/** Add points along each edge, so it bows, ripples and wavers. */
function withEdgePoints(points, corners, shake) {
  return points.flatMap(([startX, startY], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length];
    const length = Math.hypot(nextX - startX, nextY - startY);
    // Every fourth point ends a corner; an edge follows it.
    if (index % 4 !== 3 || length < 12) return [[startX, startY]];
    const { bow, phase } = corners[(index - 3) / 4];
    const stops = Math.max(2, Math.floor(length / SPACING));
    const along = Array.from({ length: stops }, (_, stop) => {
      const share = (stop + 1) / (stops + 1);
      const swell = bow * Math.sin(Math.PI * share) + RIPPLE * Math.sin(phase + (share * length) / 40);
      return [
        startX + (nextX - startX) * share + ((nextY - startY) / length) * swell + shake(),
        startY + (nextY - startY) * share - ((nextX - startX) / length) * swell + shake(),
      ];
    });
    return [[startX, startY], ...along];
  });
}

/** Join points into one closed, smooth path. */
function smoothPath(points) {
  const pointAt = (index) => points[(index + points.length) % points.length];
  const heading = (index) => {
    const [beforeX, beforeY] = pointAt(index - 1);
    const [afterX, afterY] = pointAt(index + 1);
    const length = Math.hypot(afterX - beforeX, afterY - beforeY);
    return [(afterX - beforeX) / length, (afterY - beforeY) / length];
  };
  const curves = points.map(([startX, startY], index) => {
    const [nextX, nextY] = pointAt(index + 1);
    const reach = Math.hypot(nextX - startX, nextY - startY) / 3;
    const [leaveX, leaveY] = heading(index);
    const [arriveX, arriveY] = heading(index + 1);
    return `C${startX + leaveX * reach},${startY + leaveY * reach} ${nextX - arriveX * reach},${nextY - arriveY * reach} ${nextX},${nextY}`;
  });
  return `M${pointAt(0)} ${curves.join(" ")}Z`;
}

/** Draw one box's cut-out behind its content, again whenever it resizes. */
function sketch(box) {
  const seed = Math.floor(Math.random() * 4294967296);
  const drawing = '<svg class="sketch" aria-hidden="true"><path class="line" /><path class="fill" /></svg>';
  box.insertAdjacentHTML("afterbegin", drawing);
  const [line, fill] = box.querySelectorAll(":scope > .sketch > path");
  new ResizeObserver(() => {
    const random = randomFrom(seed);
    const corners = cutCorners(random, Math.min(box.offsetWidth, box.offsetHeight));
    const outline = (inset, wobble) => {
      const shake = () => (random() - 0.5) * 2 * wobble;
      return smoothPath(withEdgePoints(cornerPoints(box, corners, inset, shake), corners, shake));
    };
    // Two unlike outlines leave an ink line of uneven weight.
    line.setAttribute("d", outline(0, 1.2));
    fill.setAttribute("d", outline(LINE, 1));
  }).observe(box);
}

document.querySelectorAll(".panel, .chip").forEach(sketch);
