// Notices of new achievements: held while keys come, shown after.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { TIER_NAMES, type Award } from "../../core/achievements/index";
import { getNotices, markNoticesSeen } from "../api-client/index";

import { BadgeHexagon } from "./Hexagon";
import "./Notices.css";

/** What a screen does with notices: fetch, hold, and let go. */
export type NoticeActions = Readonly<{
  /** Fetch earned achievements not yet shown. */
  refresh: () => void;
  /** Keys are coming: notices wait, and shown ones go. */
  hold: () => void;
  /** Typing stopped: waiting notices show. */
  release: () => void;
}>;

type NoticeContext = NoticeActions & Readonly<{ isMarked: boolean }>;

const doNothing = (): void => undefined;

// Off a Writer's screen, like the landing page, nothing is noticed.
const Notices = createContext<NoticeContext>({ refresh: doNothing, hold: doNothing, release: doNothing, isMarked: false });

type Typing = "held" | "free";
type NoticeState = Readonly<{ typing: Typing; waiting: readonly Award[]; shown: readonly Award[] }>;

const NOTHING_NOTICED: NoticeState = { typing: "free", waiting: [], shown: [] };

const held = (state: NoticeState): NoticeState =>
  state.typing === "held" && state.shown.length === 0 ? state : { ...state, typing: "held", shown: [] };

const released = (state: NoticeState): NoticeState =>
  state.typing === "free" && state.waiting.length === 0
    ? state
    : { typing: "free", waiting: [], shown: [...state.shown, ...state.waiting] };

const withFetched = (state: NoticeState, fresh: readonly Award[]): NoticeState =>
  state.typing === "held" ? { ...state, waiting: [...state.waiting, ...fresh] } : { ...state, shown: [...state.shown, ...fresh] };

// One shown notice; it links to the Achievements page.
const Notice = ({ award }: { readonly award: Award }) => (
  <a className="container notice" href="/achievements">
    <BadgeHexagon picture={award.picture} size="normal" />
    <span>
      <span className="page-meta">Achievement earned</span>
      <br />
      {award.name}
      <br />
      <span className="page-meta">
        {TIER_NAMES[award.tier]} · {award.earnedBy}
      </span>
    </span>
  </a>
);

/** Fetch notices on mount; hold them while the Writer types. */
export const NoticesProvider = ({ children }: { readonly children: ReactNode }) => {
  const [state, setState] = useState(NOTHING_NOTICED);
  // Every notice this page view has taken, so none shows twice.
  const known = useRef(new Set<string>());
  const reported = useRef(new Set<string>());

  const refresh = useCallback(() => {
    getNotices().then(
      (notices) => {
        const fresh = notices.filter((notice) => !known.current.has(notice.id));
        if (fresh.length === 0) return;
        fresh.forEach((notice) => known.current.add(notice.id));
        setState((current) => withFetched(current, fresh));
      },
      (error: unknown) => console.error("Couldn't load the notices", error),
    );
  }, []);
  const hold = useCallback(() => setState(held), []);
  const release = useCallback(() => setState(released), []);

  useEffect(refresh, [refresh]);

  // Once a notice shows, the API is told it was seen.
  useEffect(() => {
    const ids = state.shown.map((notice) => notice.id).filter((id) => !reported.current.has(id));
    if (ids.length === 0) return;
    ids.forEach((id) => reported.current.add(id));
    markNoticesSeen(ids).catch((error: unknown) => console.error("Couldn't mark the notices seen", error));
  }, [state.shown]);

  const isMarked = state.waiting.length > 0 || state.shown.length > 0;
  const value = useMemo(() => ({ refresh, hold, release, isMarked }), [refresh, hold, release, isMarked]);
  return (
    <Notices value={value}>
      {children}
      <div className="notices" role="status">
        {state.shown.map((award) => (
          <Notice key={award.id} award={award} />
        ))}
      </div>
    </Notices>
  );
};

/** Refresh, hold, and release the notices of new achievements. */
export const useNotices = (): NoticeActions => {
  const { refresh, hold, release } = useContext(Notices);
  return useMemo(() => ({ refresh, hold, release }), [refresh, hold, release]);
};

/** Whether a notice of this page view waits or shows. */
export const useNoticeMark = (): boolean => useContext(Notices).isMarked;
