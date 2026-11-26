import { useId } from "react";
import "./LogoutModal.scss";

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  message?: string;
  confirmLabel?: string;
  isPending?: boolean;
  error?: string | null;
}

const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  message = "¿Seguro que querés cerrar sesión?",
  confirmLabel = "Cerrar sesión",
  isPending = false,
  error,
}: ConfirmationModalProps) => {
  const titleId = useId();
  if (!isOpen) return null;
  return (
    <div className="logout-modal-overlay">
      <div className="logout-modal" role="alertdialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{message}</h2>

        {error && <p className="logout-modal-error" role="alert">{error}</p>}

        <div className="logout-modal-buttons">
          <button
            type="button"
            className="cancel-btn"
            onClick={onClose}
            disabled={isPending}
            autoFocus
          >
            Cancelar
          </button>

          <button
            type="button"
            className="confirm-btn"
            onClick={onConfirm}
            disabled={isPending}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
