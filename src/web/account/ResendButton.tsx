import { useEffect, useState } from "react";

import { describeProblem } from "../api-client/index";

import { useBotCheck } from "./FormPage";

const COOLDOWN_SECONDS = 60;

interface ResendButtonProps {
  readonly send: (turnstileToken: string) => Promise<void>;
}

/** "Resend link", with its bot check and a one-minute cooldown. */
export const ResendButton = ({ send }: ResendButtonProps) => {
  const botCheck = useBotCheck();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [problem, setProblem] = useState<string>();
  const isCoolingDown = secondsLeft > 0;

  useEffect(() => {
    if (!isCoolingDown) return undefined;
    const timer = window.setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [isCoolingDown, secondsLeft]);

  const resend = async () => {
    if (botCheck.token === undefined) return;
    try {
      await send(botCheck.token);
      setProblem(undefined);
      setSecondsLeft(COOLDOWN_SECONDS);
    } catch (error) {
      setProblem(describeProblem(error, "Couldn't send. Try again."));
    } finally {
      botCheck.renew();
    }
  };

  return (
    <>
      {isCoolingDown ? <p role="status">Sent again.</p> : null}
      {problem === undefined ? null : <p role="alert">{problem}</p>}
      {botCheck.box}
      <button className="button" type="button" disabled={isCoolingDown || botCheck.token === undefined} onClick={resend}>
        {isCoolingDown ? `Resend in ${secondsLeft} seconds` : "Resend link"}
      </button>
    </>
  );
};
