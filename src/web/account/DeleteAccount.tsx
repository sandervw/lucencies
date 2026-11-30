import { useState } from "react";

import { DELETION_CONFIRMATION_PHRASE, confirmsDeletion } from "../../core/accounts/index";
import { ApiError, deleteAccount, describeProblem } from "../api-client/index";

const CANCEL_FAILED = "Couldn't cancel your subscription. Nothing was deleted. Try again.";

const deletionProblem = (error: unknown): string =>
  error instanceof ApiError && error.code === "cancel_failed"
    ? CANCEL_FAILED
    : describeProblem(error, "Couldn't delete your account. Try again.");

interface DeleteAccountProps {
  /** What the Writer loses besides their Trees, or undefined. */
  readonly subscriptionNote: string | undefined;
  readonly onCancel: () => void;
}

/** The deletion question: type the phrase, then confirm. */
export const DeleteAccount = ({ subscriptionNote, onCancel }: DeleteAccountProps) => {
  const [phrase, setPhrase] = useState("");
  const [problem, setProblem] = useState<string>();

  const remove = () =>
    deleteAccount(phrase).then(
      () => window.location.assign("/"),
      (error: unknown) => setProblem(deletionProblem(error)),
    );

  return (
    <>
      <div className="modal" role="alertdialog" aria-modal="true" aria-label="Delete your account">
        <div className="display-flex-column gap-medium">
          <p>Delete your account? Your Templates, Stories, and Archive are deleted for good.</p>
          {subscriptionNote === undefined ? null : <p>{subscriptionNote}</p>}
          <input
            className="input font-medium"
            type="text"
            autoComplete="off"
            autoFocus
            aria-label={`Type ${DELETION_CONFIRMATION_PHRASE} to confirm`}
            placeholder={`Type ${DELETION_CONFIRMATION_PHRASE}`}
            value={phrase}
            onChange={(event) => setPhrase(event.currentTarget.value)}
          />
          {problem === undefined ? null : <p role="alert">{problem}</p>}
          <div className="display-flex-center">
            <button className="btn-danger" type="button" disabled={!confirmsDeletion(phrase)} onClick={remove}>
              Delete account
            </button>
            <button className="btn" type="button" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onCancel} />
    </>
  );
};
