// The Cloudflare Turnstile bot check, rendered explicitly into one box.

import { useEffect, useRef, useState } from "react";

import { isLocalHostname } from "../../core/site/index";

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const SITE_KEY = "0x4AAAAAAGXSHURT3-FIczcy";
// Cloudflare's published always-pass test key, for local hosts only.
const LOCAL_SITE_KEY = "1x00000000000000000000AA";

interface TurnstileApi {
  render: (element: HTMLElement, options: Readonly<Record<string, unknown>>) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

// One script tag per page, however many boxes mount.
const loadTurnstile = (): Promise<TurnstileApi> =>
  new Promise((resolve, reject) => {
    if (window.turnstile) {
      resolve(window.turnstile);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_URL}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not load")),
    );
    script.addEventListener("error", () => reject(new Error("Turnstile script failed to load")));
    if (existing === null) {
      script.src = SCRIPT_URL;
      script.async = true;
      document.head.append(script);
    }
  });

interface TurnstileProps {
  /** Called with a fresh token, or undefined when it expires. */
  readonly onToken: (token: string | undefined) => void;
}

/** The bot-check box; hidden unless Cloudflare needs a click. */
export const Turnstile = ({ onToken }: TurnstileProps) => {
  const box = useRef<HTMLDivElement>(null);
  const report = useRef(onToken);
  report.current = onToken;
  const [hasFailed, setFailed] = useState(false);

  useEffect(() => {
    let widgetId: string | undefined;
    let removed = false;
    const fail = (error: unknown) => {
      console.error("The bot check failed", error);
      setFailed(true);
    };
    const sitekey = isLocalHostname(window.location.hostname) ? LOCAL_SITE_KEY : SITE_KEY;
    loadTurnstile().then((turnstile) => {
      if (removed || box.current === null) return;
      widgetId = turnstile.render(box.current, {
        sitekey,
        appearance: "interaction-only",
        callback: (token: string) => report.current(token),
        "expired-callback": () => report.current(undefined),
        "error-callback": fail,
      });
    }, fail);
    return () => {
      removed = true;
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }, []);

  return (
    <>
      <div ref={box} />
      {hasFailed ? <p role="alert">The bot check couldn&apos;t load. Reload the page.</p> : null}
    </>
  );
};
