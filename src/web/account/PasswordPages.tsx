import { useState } from "react";
import type { FormEvent } from "react";

import { ApiError, describeProblem, requestPasswordReset, resetPassword } from "../api-client/index";

import { AccountPage, useBotCheck } from "./AccountPage";
import { ResendButton } from "./ResendButton";

/** Ask for a reset link, then "Check your email". */
export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const botCheck = useBotCheck();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (botCheck.token === undefined) return;
    try {
      await requestPasswordReset(email, botCheck.token);
      setSentTo(email);
    } catch (error) {
      setProblem(describeProblem(error, "Couldn't send. Try again."));
      botCheck.renew();
    }
  };

  if (sentTo !== undefined) {
    return (
      <AccountPage title="Check your email">
        <div className="display-flex-column gap-medium">
          <p>If {sentTo} has an account, a reset link is on its way.</p>
          <ResendButton send={(token) => requestPasswordReset(sentTo, token)} />
          <a className="link" href="/login">
            Back to log in
          </a>
        </div>
      </AccountPage>
    );
  }

  return (
    <AccountPage title="Forgot password">
      <form className="display-flex-column gap-medium" onSubmit={submit}>
        <p>We&apos;ll email you a reset link.</p>
        <input
          className="input font-medium"
          type="email"
          aria-label="Email"
          placeholder="Email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.currentTarget.value)}
        />
        {botCheck.box}
        {problem === undefined ? null : <p role="alert">{problem}</p>}
        <button className="btn" type="submit" disabled={botCheck.token === undefined}>
          Send link
        </button>
        <a className="link" href="/login">
          Back to log in
        </a>
      </form>
    </AccountPage>
  );
};

type ResetStep = "reset" | "expired" | "done";

// Better Auth lands here with ?token= or ?error=INVALID_TOKEN.
const linkToken = (): string | undefined => {
  const query = new URLSearchParams(window.location.search);
  return query.get("error") === null ? (query.get("token") ?? undefined) : undefined;
};

/** Set a new password from the emailed link. */
export const ResetPasswordPage = () => {
  const [token] = useState(linkToken);
  const [step, setStep] = useState<ResetStep>(token === undefined ? "expired" : "reset");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (token === undefined) return;
    try {
      await resetPassword(token, password);
      setStep("done");
    } catch (error) {
      const hasExpired = error instanceof ApiError && error.code === "INVALID_TOKEN";
      if (hasExpired) setStep("expired");
      else setProblem(describeProblem(error, "Couldn't set the password. Try again."));
    }
  };

  if (step === "expired") {
    return (
      <AccountPage title="Reset password">
        <p className="page-meta" role="alert">
          This link has expired.
        </p>
        <a className="link" href="/forgot-password">
          Send a new link
        </a>
      </AccountPage>
    );
  }
  if (step === "done") {
    return (
      <AccountPage title="Reset password">
        <p className="page-meta">Your new password is set.</p>
        <a className="link" href="/login">
          Log in
        </a>
      </AccountPage>
    );
  }
  return (
    <AccountPage title="Reset password">
      <form className="display-flex-column gap-medium" onSubmit={submit}>
        <input
          className="input font-medium"
          type="password"
          aria-label="New password"
          placeholder="New password, 8 characters or more"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        {problem === undefined ? null : <p role="alert">{problem}</p>}
        <button className="btn" type="submit">
          Set password
        </button>
      </form>
    </AccountPage>
  );
};
