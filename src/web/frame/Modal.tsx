import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  /** What the dialog is called, read out when it opens. */
  readonly label: string;
  /** A question to answer first, or a dialog to read. */
  readonly role: "alertdialog" | "dialog";
  /** Extra classes, like a wider dialog's. */
  readonly className?: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** A card over a dimmed screen; Escape or the backdrop closes it. */
export const Modal = ({ label, role, className = "", onClose, children }: ModalProps) =>
  // On the body, so no column stacks its cards over it.
  createPortal(
    <>
      <div
        className={`modal${className}`}
        role={role}
        aria-modal="true"
        aria-label={label}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <div className="display-flex-column gap-medium">{children}</div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </>,
    document.body,
  );
