// Hand-cut boxes: each panel and button gets its own inked outline.

import { freshSeed, randomFrom, type Random } from "./random";
import "./cutouts.css";
import cutoutStyles from "./cutouts.css?inline";

// What gets a cut-out: the boxes the first rule of cutouts.css names.
const CUT = firstSelectorOf(cutoutStyles);
const LINE = 4;
const SPACING = 45;
const RIPPLE = 1.6;
// A dotted cut-out: a dashed line round see-through paint.
const DOTTED = 'fill="none" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="13 9"';
const SEE_THROUGH = 0.6;
// Room round a cut-out, so a bowed edge is never clipped.
const MARGIN = 7;
// Grain: specks about a pixel wide, from a tile of noise.
const GRAIN_TILE = 256;
const GRAIN_FREQUENCY = 0.85;
// Dark specks take the noise's highs; light specks take its lows.
const DARK_SPECKS = "6 0 0 0 -3.3";
const LIGHT_SPECKS = "-6 0 0 0 2.7";

type Point = readonly [number, number];
type Size = Readonly<{ width: number; height: number }>;
type Corner = Readonly<{
  radiusX: number;
  radiusY: number;
  strayX: number;
  strayY: number;
  bow: number;
  phase: number;
}>;

// The selector of a stylesheet's first rule, past its comments.
function firstSelectorOf(styles: string): string {
  const selector = styles.replace(/\/\*.*?\*\//gs, "").split("{", 1)[0]?.trim();
  if (selector === undefined || selector === "") throw new Error("cutouts.css names no boxes");
  return selector;
}

// Each corner's shape, and the bow of the edge after it.
function cutCorners(random: Random, shortSide: number): readonly Corner[] {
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

// The corner points round a box, clockwise from the top left.
function cornerPoints(size: Size, corners: readonly Corner[], inset: number, shake: Random): Point[] {
  const points: Point[] = [];
  corners.forEach((corner, index) => {
    const radiusX = Math.max(corner.radiusX - inset, 3);
    const radiusY = Math.max(corner.radiusY - inset, 3);
    const fromLeft = MARGIN + inset + corner.strayX + radiusX;
    const fromTop = MARGIN + inset + corner.strayY + radiusY;
    const centreX = index === 1 || index === 2 ? size.width - fromLeft : fromLeft;
    const centreY = index >= 2 ? size.height - fromTop : fromTop;
    for (const step of [0, 1, 2, 3]) {
      const angle = ((180 + 90 * index + 30 * step) * Math.PI) / 180;
      points.push([centreX + radiusX * Math.cos(angle) + shake(), centreY + radiusY * Math.sin(angle) + shake()]);
    }
  });
  return points;
}

// Points along each edge, so it bows, ripples and wavers.
function withEdgePoints(points: readonly Point[], corners: readonly Corner[], shake: Random): Point[] {
  return points.flatMap(([startX, startY], index): Point[] => {
    const [nextX, nextY] = points[(index + 1) % points.length] ?? [startX, startY];
    const length = Math.hypot(nextX - startX, nextY - startY);
    const corner = corners[(index - 3) / 4];
    // Every fourth point ends a corner; an edge follows it.
    if (corner === undefined || length < 12) return [[startX, startY]];
    const stops = Math.max(2, Math.floor(length / SPACING));
    const along = Array.from({ length: stops }, (_, stop): Point => {
      const share = (stop + 1) / (stops + 1);
      const swell = corner.bow * Math.sin(Math.PI * share) + RIPPLE * Math.sin(corner.phase + (share * length) / 40);
      return [
        startX + (nextX - startX) * share + ((nextY - startY) / length) * swell + shake(),
        startY + (nextY - startY) * share - ((nextX - startX) / length) * swell + shake(),
      ];
    });
    return [[startX, startY], ...along];
  });
}

// One closed, smooth path through the points.
function smoothPath(points: readonly Point[]): string {
  const pointAt = (index: number): Point => points[(index + points.length) % points.length] ?? [0, 0];
  const heading = (index: number): Point => {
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
    const numbers = [startX + leaveX * reach, startY + leaveY * reach, nextX - arriveX * reach, nextY - arriveY * reach, nextX, nextY];
    return `C${numbers.map((number) => number.toFixed(1)).join(" ")}`;
  });
  const [firstX, firstY] = pointAt(0);
  return `M${firstX.toFixed(1)} ${firstY.toFixed(1)}${curves.join("")}Z`;
}

// A grain pattern: the paint, flecked with dark and light specks.
function grainOf(paint: string, speckDark: string, speckLight: string): string {
  const tile = `width="${GRAIN_TILE}" height="${GRAIN_TILE}"`;
  const specks = (colour: string, weights: string, name: string): string =>
    `<feColorMatrix in="noise" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${weights}" result="${name}-mask"/>` +
    `<feFlood flood-color="${colour}"/><feComposite in2="${name}-mask" operator="in" result="${name}"/>`;
  return (
    `<defs><filter id="specks" filterUnits="userSpaceOnUse" x="0" y="0" ${tile}>` +
    `<feTurbulence type="fractalNoise" baseFrequency="${GRAIN_FREQUENCY}" numOctaves="2" stitchTiles="stitch" result="noise"/>` +
    specks(speckDark, DARK_SPECKS, "dark") +
    specks(speckLight, LIGHT_SPECKS, "light") +
    `<feMerge><feMergeNode in="dark"/><feMergeNode in="light"/></feMerge></filter>` +
    `<pattern id="grain" patternUnits="userSpaceOnUse" ${tile}>` +
    `<rect ${tile} fill="${paint}"/><rect ${tile} filter="url(#specks)"/></pattern></defs>`
  );
}

// Paint one box: an ink shape with a paint shape inside it.
function drawCutout(box: HTMLElement, seed: number): void {
  const size = { width: box.offsetWidth, height: box.offsetHeight };
  const shortSide = Math.min(size.width, size.height) - 2 * MARGIN;
  // A box too small to cut keeps no stale shape.
  box.style.backgroundImage = "";
  if (shortSide < MARGIN) return;
  const random = randomFrom(seed);
  const corners = cutCorners(random, shortSide);
  const colours = getComputedStyle(box);
  const colourOf = (name: string): string => colours.getPropertyValue(name).trim();
  const shape = (inset: number, wobble: number, paint: string): string => {
    const shake = () => (random() - 0.5) * 2 * wobble;
    const path = smoothPath(withEdgePoints(cornerPoints(size, corners, inset, shake), corners, shake));
    return `<path d="${path}" ${paint}/>`;
  };
  const ink = colourOf("--cut-ink");
  const paint = colourOf("--cut-paint");
  const speckDark = colourOf("--cut-speck-dark");
  const speckLight = colourOf("--cut-speck-light");
  const isGrained = speckDark !== "" && speckLight !== "";
  const grain = isGrained ? grainOf(paint, speckDark, speckLight) : "";
  // Two unlike outlines leave an ink line of uneven weight.
  const solid = () => shape(0, 1.2, `fill="${ink}"`) + shape(LINE, 1, isGrained ? 'fill="url(#grain)"' : `fill="${paint}"`);
  const dotted = () => shape(LINE, 1, `fill="${paint}" fill-opacity="${SEE_THROUGH}"`) + shape(LINE / 2, 1, `stroke="${ink}" ${DOTTED}`);
  const shapes = colourOf("--cut-line") === "dotted" ? dotted() : solid();
  const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.width} ${size.height}" preserveAspectRatio="none">${grain}${shapes}</svg>`;
  box.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(picture)}")`;
}

/** Keep every cut-out drawn as boxes appear, resize, and change theme. */
export function drawCutouts(): void {
  const seeds = new WeakMap<Element, number>();
  const draw = (box: Element): void => {
    if (!(box instanceof HTMLElement)) return;
    const seed = seeds.get(box) ?? freshSeed();
    seeds.set(box, seed);
    drawCutout(box, seed);
  };
  const sizes = new ResizeObserver((entries) => entries.forEach((entry) => draw(entry.target)));
  const watchBox = (node: Node): void => {
    if (node instanceof Element && node.matches(CUT)) sizes.observe(node);
  };
  // A class may make a box a cut-out, or change its colours.
  const repaint = (node: Node): void => {
    watchBox(node);
    if (node instanceof Element && node.matches(CUT)) draw(node);
  };
  const watch = (node: Node): void => {
    watchBox(node);
    if (node instanceof Element) node.querySelectorAll(CUT).forEach(watchBox);
  };
  const changes = new MutationObserver((records) => {
    for (const record of records) {
      // A theme switch repaints every box; a class change, one.
      if (record.attributeName === "data-theme") document.querySelectorAll(CUT).forEach(draw);
      if (record.attributeName === "class") repaint(record.target);
      record.addedNodes.forEach(watch);
    }
  });
  changes.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributeFilter: ["class", "data-theme"],
  });
  watch(document.body);
}
