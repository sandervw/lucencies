// The app's icons: flat accent shapes that icons.css outlines in ink.

import type { ReactNode } from "react";

import "./icons.css";

// A line inked onto a shape, never filled.
const inked = (path: string): ReactNode => <path d={path} fill="none" />;

// The box the archive and restore icons share.
const box = (arrow: string): ReactNode => (
  <>
    <path d="M2.8 4.3 L21.2 3.9 L21.4 8.3 L2.6 8.5 Z" />
    <path d="M4.2 8.5 L19.8 8.3 L19.6 20.6 L4.4 20.8 Z" />
    {inked(arrow)}
  </>
);

const ICONS = {
  drag: (
    <path
      strokeWidth="1"
      transform="translate(12 12) scale(1.12) translate(-12 -12)"
      d="M12.1 0.9 L15.8 5.9 L13.4 5.7 L13.6 10.6 L18.1 10.4 L18.3 8.2 L23.1 12.1 L18.1 15.8 L18.3 13.4 L13.4 13.6 L13.6 18.1 L15.8 18.3 L11.9 23.1 L8.2 18.1 L10.6 18.3 L10.4 13.4 L5.9 13.6 L5.7 15.8 L0.9 11.9 L5.9 8.2 L5.7 10.6 L10.6 10.4 L10.4 5.9 L8.2 5.7 Z"
    />
  ),
  bin: (
    <>
      {inked("M9.4 5.6 L9.7 3.4 L14.3 3.2 L14.6 5.5")}
      <path d="M3.8 5.9 L20.2 5.5 L20.4 8.3 L3.6 8.6 Z" />
      <path d="M5.6 8.6 L18.4 8.3 L17.4 21.3 L6.7 21.5 Z" />
      {inked("M9.7 11.6 L10 18.4 M14.3 11.5 L14 18.3")}
    </>
  ),
  plus: (
    <path d="M9.3 2.6 L14.8 2.4 L14.6 9.2 L21.5 9.4 L21.3 14.8 L14.7 14.6 L14.9 21.4 L9.2 21.6 L9.4 14.7 L2.5 14.9 L2.7 9.3 L9.5 9.1 Z" />
  ),
  back: <path d="M2.4 12.3 L10.9 4.2 L11.2 8.9 L21.4 9.3 L21 15.2 L11.1 14.9 L11.4 19.9 Z" />,
  archive: box("M12 11.2 L12.1 17.4 M9.5 15 L12.1 17.6 L14.6 14.9"),
  restore: box("M12.1 17.6 L12 11.3 M9.4 13.7 L12 11.1 L14.6 13.6"),
  sun: (
    <>
      <polygon points="22.5,12 18.5,14.7 19.4,19.4 14.7,18.5 12,22.5 9.3,18.5 4.6,19.4 5.5,14.7 1.5,12 5.5,9.3 4.6,4.6 9.3,5.5 12,1.5 14.7,5.5 19.4,4.6 18.5,9.3" />
      <circle cx="12" cy="12" r="4.3" />
    </>
  ),
  heart: (
    <path d="M12.1 20.8 C6.2 16.4 2.6 12.9 2.8 8.6 C3 5.4 5.6 3.4 8.3 3.6 C9.9 3.7 11.3 4.6 12 6 C12.9 4.5 14.4 3.5 16.2 3.6 C19 3.7 21.3 5.9 21.2 8.9 C21.1 13.1 17.6 16.5 12.1 20.8 Z" />
  ),
  moon: <path d="M20.2 14.6 A9 9 0 1 1 9.4 3.8 A7.2 7.2 0 0 0 20.2 14.6 Z" />,
  leaf: (
    <g strokeWidth="1.2">
      <path d="M3.6 20.4 C3.2 10.4 9.8 3.4 20.6 3.6 C20.8 14.2 14.2 20.8 3.6 20.4 Z" />
      {inked("M3.6 20.4 L14.2 9.8")}
    </g>
  ),
} as const;

/** The names of the icons the app draws. */
export type IconName = keyof typeof ICONS;

// The back arrow's box hugs it, leaving no blank band.
const VIEW_BOXES: Partial<Record<IconName, string>> = { back: "1.7 3.5 20.4 17.1" };

/** One icon; its button carries the label. */
export const Icon = ({ name }: { readonly name: IconName }) => (
  <svg viewBox={VIEW_BOXES[name] ?? "0 0 24 24"} strokeWidth="1.4" aria-hidden="true">
    {ICONS[name]}
  </svg>
);
