import { useState } from "react";
import type { ReactNode } from "react";

import { useSession } from "../api-client/index";
import { Frame, Turnstile } from "../frame/index";

interface AccountPageProps {
  readonly title: string;
  readonly children: ReactNode;
}

/** A titled account form under the top bar. */
export const AccountPage = ({ title, children }: AccountPageProps) => (
  <Frame session={useSession()}>
    <main className="page container">
      <h1 className="page-title">{title}</h1>
      {children}
    </main>
  </Frame>
);

/** A bot-check box, its token, and a renew action. */
export const useBotCheck = () => {
  const [token, setToken] = useState<string>();
  const [round, setRound] = useState(0);
  const renew = () => {
    setToken(undefined);
    setRound((current) => current + 1);
  };
  return { token, renew, box: <Turnstile key={round} onToken={setToken} /> };
};

const EMAIL_KEY = "lucencies-pending-email";

/** Remember the address a link went to, for the check screen. */
export function rememberEmail(email: string): void {
  try {
    window.sessionStorage.setItem(EMAIL_KEY, email);
  } catch (error) {
    console.warn("Could not remember the address for this tab", error);
  }
}

/** The remembered address, or "your email" when none is stored. */
export function rememberedEmail(): string {
  try {
    return window.sessionStorage.getItem(EMAIL_KEY) ?? "your email";
  } catch (error) {
    console.warn("Could not read the remembered address", error);
    return "your email";
  }
}
