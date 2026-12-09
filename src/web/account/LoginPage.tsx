import { useState } from "react";

import { WRITER_LANDING_PATH } from "../../core/site/index";
import { ApiError, describeProblem, logIn } from "../api-client/index";

import { BotCheckedSubmit, EmailField, FormPage, useBotCheck } from "./FormPage";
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

  const submit = botCheck.submitWith(
    async (turnstileToken) => {
      await logIn({ email, password, turnstileToken });
      window.location.assign(WRITER_LANDING_PATH);
    },
    (error) => setProblem(loginProblem(error)),
  );

  return (
    <FormPage title="Log in">
      <form className="display-flex-column gap-medium" onSubmit={submit}>
        <EmailField email={email} onChange={setEmail} />
        <input
          className="input"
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
        <BotCheckedSubmit token={botCheck.token} label="Log in" />
        <GoogleButton />
        <a className="link" href="/forgot-password">
          Forgot password?
        </a>
        <a className="link" href="/signup">
          New here? Sign up
        </a>
      </form>
    </FormPage>
  );
};
