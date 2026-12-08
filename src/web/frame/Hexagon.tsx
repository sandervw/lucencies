// Hand-cut hexagons: each achievement's badge sits in one.

import { useState } from "react";
import type { ReactNode } from "react";

import type { Award } from "../../core/achievements/index";

import badgesUrl from "./badges.svg";
import "./Hexagon.css";

const HEX_SIZE = 100;
const HEX_LINE = 5;
const HEX_ROUNDING = 9;
const SEED_RANGE = 4294967296;

type Point = readonly [number, number];
type Random = () => number;

// A repeatable random source, so a frame keeps its shape.
function randomFrom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % SEED_RANGE;
    return state / SEED_RANGE;
  };
}

// Six corners, point up, each a little astray.
function hexCorners(random: Random, inset: number): Point[] {
  const middle = HEX_SIZE / 2;
  return [0, 1, 2, 3, 4, 5].map((corner): Point => {
    const angle = ((60 * corner - 90 + random() * 5 - 2.5) * Math.PI) / 180;
    const reach = middle - inset - random() * 3.5;
    return [middle + reach * Math.cos(angle), middle + reach * Math.sin(angle)];
  });
}

// A point a short way from one corner toward another.
function stepToward([fromX, fromY]: Point, [toX, toY]: Point): string {
  const share = HEX_ROUNDING / Math.hypot(toX - fromX, toY - fromY);
  return `${(fromX + (toX - fromX) * share).toFixed(1)} ${(fromY + (toY - fromY) * share).toFixed(1)}`;
}

// One closed path through the corners, each corner rounded.
function hexPath(corners: readonly Point[]): string {
  const cornerAt = (index: number): Point => corners[(index + corners.length) % corners.length] ?? [0, 0];
  const turns = corners.map((corner, index) => {
    const enter = stepToward(corner, cornerAt(index - 1));
    const leave = stepToward(corner, cornerAt(index + 1));
    return `${index === 0 ? "M" : "L"}${enter} Q${corner[0].toFixed(1)} ${corner[1].toFixed(1)} ${leave}`;
  });
  return `${turns.join(" ")}Z`;
}

type FramePaths = Readonly<{ line: string; fill: string }>;

// Two unlike outlines leave an ink line of uneven weight.
function cutFrame(): FramePaths {
  const random = randomFrom(Math.floor(Math.random() * SEED_RANGE));
  return { line: hexPath(hexCorners(random, 1)), fill: hexPath(hexCorners(random, 1 + HEX_LINE)) };
}

interface HexagonProps {
  readonly className: string;
  readonly children: ReactNode;
}

// Cut once per mount; a re-render keeps the same frame.
const Hexagon = ({ className, children }: HexagonProps) => {
  const [frame] = useState(cutFrame);
  return (
    <span className={className}>
      <svg className="hexagon-frame" viewBox={`0 0 ${HEX_SIZE} ${HEX_SIZE}`} aria-hidden="true">
        <path className="hexagon-line" d={frame.line} />
        <path className="hexagon-fill" d={frame.fill} />
      </svg>
      {children}
    </span>
  );
};

/** An achievement's picture: a drawn symbol, or a found one's paths. */
export type Picture = Award["picture"];

// An achievement's picture, with no frame.
const Badge =({ picture }: { readonly picture: Picture }) => {
  if (picture.kind === "open") {
    return (
      <svg className="badge" aria-hidden="true">
        <use href={`${badgesUrl}#${picture.symbol}`} />
      </svg>
    );
  }
  return (
    <svg className="badge" viewBox="0 0 100 100" aria-hidden="true">
      <path d={picture.shapePath} />
      <path fill="currentColor" fillRule="evenodd" d={picture.inkPath} />
    </svg>
  );
};

/** How big a hexagon is: the page's, or a Story's small one. */
export type HexagonSize = "normal" | "small";

interface BadgeHexagonProps {
  readonly picture: Picture;
  readonly size: HexagonSize;
}

/** A badge in its hand-cut hexagon. */
export const BadgeHexagon = ({ picture, size }: BadgeHexagonProps) => (
  <Hexagon className={size === "small" ? "hexagon hexagon-small" : "hexagon"}>
    <Badge picture={picture} />
  </Hexagon>
);

/** A hidden achievement's dark hexagon, holding a question mark. */
export const DarkHexagon = () => (
  <Hexagon className="hexagon hexagon-dark">
    <span aria-hidden="true">?</span>
  </Hexagon>
);
