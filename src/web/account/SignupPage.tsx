import { useState } from "react";
import type { FormEvent } from "react";

import { describeProblem, resendVerification, signUp } from "../api-client/index";

import { AccountPage, rememberEmail, rememberedEmail, useBotCheck } from "./AccountPage";
import { GoogleButton } from "./GoogleButton";
import { ResendButton } from "./ResendButton";

const CheckEmail = ({ email }: { readonly email: string }) => (
  <div className="display-flex-column gap-medium">
    <p>We sent a verification link to {email}.</p>
    <ResendButton send={(token) => resendVerification(email, token)} />
    <a className="link" href="/signup">
      Wrong address? Sign up again
    </a>
  </div>
);

/** The "Check your email" screen reached by address, as after a reload. */
export const CheckEmailPage = () => (
  <AccountPage title="Check your email">
    <CheckEmail email={rememberedEmail()} />
  </AccountPage>
);

/** Sign up with email, then "Check your email" on the same screen. */
export const SignupPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const botCheck = useBotCheck();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (botCheck.token === undefined) return;
    try {
      await signUp({ email, password, turnstileToken: botCheck.token });
      rememberEmail(email);
      window.history.pushState(null, "", "/check-email");
      setSentTo(email);
    } catch (error) {
      setProblem(describeProblem(error, "Couldn't sign up. Try again."));
      botCheck.renew();
    }
  };

  if (sentTo !== undefined) {
    return (
      <AccountPage title="Check your email">
        <CheckEmail email={sentTo} />
      </AccountPage>
    );
  }

  return (
    <AccountPage title="Sign up">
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
          placeholder="Password, 8 characters or more"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        {botCheck.box}
        {problem === undefined ? null : <p role="alert">{problem}</p>}
        <button className="btn" type="submit" disabled={botCheck.token === undefined}>
          Sign up
        </button>
        <GoogleButton />
        <a className="link" href="/login">
          Have an account? Log in
        </a>
      </form>
    </AccountPage>
  );
};
