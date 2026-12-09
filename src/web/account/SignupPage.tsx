import { useState } from "react";

import { PASSWORD_MINIMUM_LENGTH } from "../../core/accounts/index";
import { describeProblem, resendVerification, signUp } from "../api-client/index";

import { BotCheckedSubmit, EmailField, FormPage, rememberEmail, rememberedEmail, useBotCheck } from "./FormPage";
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
  <FormPage title="Check your email">
    <CheckEmail email={rememberedEmail()} />
  </FormPage>
);

/** Sign up with email, then "Check your email" on the same screen. */
export const SignupPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const botCheck = useBotCheck();

  const submit = botCheck.submitWith(
    async (turnstileToken) => {
      await signUp({ email, password, turnstileToken });
      rememberEmail(email);
      window.history.pushState(null, "", "/check-email");
      setSentTo(email);
    },
    (error) => setProblem(describeProblem(error, "Couldn't sign up. Try again.")),
  );

  if (sentTo !== undefined) {
    return (
      <FormPage title="Check your email">
        <CheckEmail email={sentTo} />
      </FormPage>
    );
  }

  return (
    <FormPage title="Sign up">
      <form className="display-flex-column gap-medium" onSubmit={submit}>
        <EmailField email={email} onChange={setEmail} />
        <input
          className="input"
          type="password"
          aria-label="Password"
          placeholder={`Password, ${PASSWORD_MINIMUM_LENGTH} characters or more`}
          autoComplete="new-password"
          required
          minLength={PASSWORD_MINIMUM_LENGTH}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        {botCheck.box}
        {problem === undefined ? null : <p role="alert">{problem}</p>}
        <BotCheckedSubmit token={botCheck.token} label="Sign up" />
        <GoogleButton />
        <a className="link" href="/login">
          Have an account? Log in
        </a>
      </form>
    </FormPage>
  );
};
