import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { useSession } from "../api-client/index";
import { Frame, Turnstile } from "../frame/index";

interface FormPageProps {
  readonly title: string;
  readonly children: ReactNode;
}

/** A titled account form under the top bar. */
export const FormPage = ({ title, children }: FormPageProps) => (
  <Frame session={useSession()}>
    <main className="page-form container">
      <h1 className="page-title">{title}</h1>
      {children}
    </main>
  </Frame>
);

/** A bot-check box, its token, a renew action, and a form submit. */
export const useBotCheck = () => {
  const [token, setToken] = useState<string>();
  const [round, setRound] = useState(0);
  const renew = () => {
    setToken(undefined);
    setRound((current) => current + 1);
  };
  // Sends with the token; a failure is reported and the check renewed.
  const submitWith =
    (send: (turnstileToken: string) => Promise<void>, onFailure: (error: unknown) => void) =>
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (token === undefined) return;
      try {
        await send(token);
      } catch (error) {
        onFailure(error);
        renew();
      }
    };
  return { token, renew, submitWith, box: <Turnstile key={round} onToken={setToken} /> };
};

interface BotCheckedSubmitProps {
  readonly token: string | undefined;
  readonly label: string;
}

/** A form's submit button, held until the bot check passes. */
export const BotCheckedSubmit = ({ token, label }: BotCheckedSubmitProps) => (
  <button className="button" type="submit" disabled={token === undefined}>
    {label}
  </button>
);

interface EmailFieldProps {
  readonly email: string;
  readonly onChange: (email: string) => void;
}

/** The email input every account form asks for. */
export const EmailField = ({ email, onChange }: EmailFieldProps) => (
  <input
    className="input"
    type="email"
    aria-label="Email"
    placeholder="Email"
    autoComplete="email"
    required
    value={email}
    onChange={(event) => onChange(event.currentTarget.value)}
  />
);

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
