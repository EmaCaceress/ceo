import { useEffect, useId, useRef } from "react";
import type { NotificationSummary } from "../../server/server";
import "../logoutModal/LogoutModal.scss";
import "./NotificationDetail.scss";

const dateFormat = new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" });

export function NotificationTime({ date }: { date: string }) {
  return <time dateTime={date}>{dateFormat.format(new Date(date))}</time>;
}

interface NotificationDetailProps {
  item: NotificationSummary;
  description?: string;
  error?: string;
  onClose: () => void;
}

export default function NotificationDetail({ item, description, error, onClose }: NotificationDetailProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="logout-modal-overlay notification-modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="logout-modal notification-modal__card">
        <div className="notification-modal__top">
          <NotificationTime date={item.publishedAt} />
          <button type="button" onClick={close} aria-label="Cerrar notificación" autoFocus>×</button>
        </div>
        <div className="notification-modal__content">
          <h2 id={titleId}>{item.title}</h2>
          {error && <p className="logout-modal-error" role="alert">{error}</p>}
          {!error && (
            description === undefined
              ? <p role="status">Cargando notificación…</p>
              : <p className="notification-modal__description">{description}</p>
          )}
          <p className="notification-modal__author">Publicado por {item.publisherName}</p>
        </div>
      </div>
    </dialog>
  );
}
