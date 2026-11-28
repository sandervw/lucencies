import { useState } from "react";
import type { FormEvent } from "react";

import { ApiError, describeProblem, logIn } from "../api-client/index";

import { AccountPage, useBotCheck } from "./AccountPage";
import { GoogleButton } from "./GoogleButton";

const WRONG = "Wrong email or password.";
const UNVERIFIED = "Verify your email first. We sent the link again.";

// Unknown email and wrong password share one message.
const loginProblem = (error: unknown): string => {
  if (error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED") return UNVERIFIED;
  if (error instanceof ApiError && error.status === 401) return WRONG;
  return describeProblem(error, "Couldn't log in. Try again.");
};

/** Log in with email and password; lands in Stories. */
export const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const botCheck = useBotCheck();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (botCheck.token === undefined) return;
    try {
      await logIn({ email, password, turnstileToken: botCheck.token });
      window.location.assign("/stories");
    } catch (error) {
      setProblem(loginProblem(error));
      botCheck.renew();
    }
  };

  return (
    <AccountPage title="Log in">
      <form className="display-flex-column gap-medium" onSubmit={submit}>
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
        <input
          className="input font-medium"
          type="password"
          aria-label="Password"
          placeholder="Password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        {botCheck.box}
        {problem === undefined ? null : <p role="alert">{problem}</p>}
        <button className="btn" type="submit" disabled={botCheck.token === undefined}>
          Log in
        </button>
        <GoogleButton />
        <a className="link" href="/forgot-password">
          Forgot password?
        </a>
        <a className="link" href="/signup">
          New here? Sign up
        </a>
      </form>
    </AccountPage>
  );
};
