import { useState } from "react";

import { WRITER_LANDING_PATH } from "../../core/site/index";
import { continueWithGoogle, describeProblem, useGoogleSignIn } from "../api-client/index";

/** "Continue with Google", shown only where this deploy offers it. */
export const GoogleButton = () => {
  const isOffered = useGoogleSignIn();
  const [problem, setProblem] = useState<string>();
  if (!isOffered) {
    return null;
  }
  const start = () =>
    continueWithGoogle(WRITER_LANDING_PATH).catch((error: unknown) =>
      setProblem(describeProblem(error, "Google sign-in failed. Try again.")),
    );
  return (
    <>
      <button className="button" type="button" onClick={start}>
        Continue with Google
      </button>
      {problem === undefined ? null : <p role="alert">{problem}</p>}
    </>
  );
};
