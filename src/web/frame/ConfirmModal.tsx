interface ConfirmModalProps {
  readonly question: string;
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/** A question over the screen; nothing happens until it is answered. */
export const ConfirmModal = ({ question, confirmLabel, onConfirm, onCancel }: ConfirmModalProps) => (
  <>
    <div
      className="modal"
      role="alertdialog"
      aria-modal="true"
      aria-label={question}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <div className="display-flex-column gap-medium">
        <p>{question}</p>
        <div className="display-flex-center">
          <button className="button-danger" type="button" onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button className="button" type="button" autoFocus onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
    <div className="modal-backdrop" onClick={onCancel} />
  </>
);
