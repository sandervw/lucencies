import { Modal } from "./Modal";

interface ConfirmModalProps {
  readonly question: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/** A delete question over the screen; nothing happens until it is answered. */
export const ConfirmModal = ({ question, onConfirm, onCancel }: ConfirmModalProps) => (
  <Modal label={question} role="alertdialog" onClose={onCancel}>
    <p>{question}</p>
    <div className="display-flex-center">
      <button className="button-danger" type="button" onClick={onConfirm}>
        Delete
      </button>
      <button className="button" type="button" autoFocus onClick={onCancel}>
        Cancel
      </button>
    </div>
  </Modal>
);
