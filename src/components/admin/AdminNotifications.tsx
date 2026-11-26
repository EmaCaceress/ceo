import { useEffect, useRef, useState, type FormEvent } from "react";
import { useOutletContext } from "react-router-dom";
import toast from "react-hot-toast";
import type { PrivateLayoutContext } from "../../App";
import { deleteNotification, getNotificationHistory, publishNotification, type PublishedNotification } from "../../server/server";
import ConfirmationModal from "../logoutModal/LogoutModal";
import { NotificationTime } from "../notifications/NotificationDetail";
import "./AdminPanel.scss";

export default function AdminNotifications() {
  const { refreshNotifications } = useOutletContext<PrivateLayoutContext>();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [history, setHistory] = useState<PublishedNotification[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [notificationToDelete, setNotificationToDelete] = useState<PublishedNotification | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    const request = new AbortController();
    getNotificationHistory(request.signal)
      .then((data) => {
        if (request.signal.aborted) return;
        const loadedIds = new Set(data.map((item) => item.id));
        setHistory((current) => [...current.filter((item) => !loadedIds.has(item.id)), ...data]);
      })
      .catch((error: Error) => {
        if (!request.signal.aborted) setHistoryError(error.message);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoadingHistory(false);
      });
    return () => request.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (!title.trim() || !description.trim()) {
      setFormError("Ingresá un título y una descripción");
      return;
    }

    submitting.current = true;
    setSending(true);
    setFormError(null);
    try {
      const notification = await publishNotification(title, description);
      setHistory((current) => [notification, ...current.filter((item) => item.id !== notification.id)]);
      setTitle("");
      setDescription("");
      refreshNotifications();
      toast.success("Notificación publicada");
    } catch (error) {
      setFormError((error as Error).message);
    } finally {
      submitting.current = false;
      setSending(false);
    }
  }

  async function handleDelete() {
    if (!notificationToDelete || deleting) return;
    const { id } = notificationToDelete;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { message } = await deleteNotification(id);
      setHistory((current) => current.filter((item) => item.id !== id));
      setNotificationToDelete(null);
      refreshNotifications();
      toast.success(message);
    } catch (error) {
      setDeleteError((error as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="admin-panel admin-notifications">
      <div className="admin-card">
        <div className="heading">
          <h1 className="title">Notificaciones</h1>
        </div>
        <form className="admin-notifications__form" onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="notification-title">Título</label>
            <input id="notification-title" required value={title} readOnly={sending}
              onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="input-group">
            <label htmlFor="notification-description">Descripción</label>
            <textarea id="notification-description" required rows={6} value={description} readOnly={sending}
              onChange={(event) => setDescription(event.target.value)} />
          </div>
          {formError && <p className="admin-notifications__error" role="alert">{formError}</p>}
          <div className="container-btn">
            <button type="submit" className="save-btn" disabled={sending}>
              {sending ? "Enviando…" : "Enviar notificación"}
            </button>
          </div>
        </form>
      </div>

      <section className="admin-card admin-notifications__history" aria-labelledby="notification-history">
        <div className="heading">
          <h2 id="notification-history">Historial de publicaciones</h2>
        </div>
        {loadingHistory && <p role="status">Cargando historial…</p>}
        {historyError && <p className="admin-notifications__error" role="alert">{historyError}</p>}
        {!loadingHistory && !historyError && history.length === 0 && <p>Todavía no hay publicaciones.</p>}
        <ul>
          {history.map((item) => (
            <li key={item.id} className="user-item">
              <div className="admin-notifications__item-header">
                <h3>{item.title}</h3>
                <button
                  type="button"
                  className="admin-notifications__delete"
                  aria-label={`Eliminar notificación: ${item.title}`}
                  title="Eliminar notificación"
                  disabled={loadingHistory}
                  onClick={() => {
                    setDeleteError(null);
                    setNotificationToDelete(item);
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7" />
                  </svg>
                </button>
              </div>
              <p className="admin-notifications__description">{item.description}</p>
              <div className="admin-notifications__meta">
                <span>Publicado por {item.publisherName}</span>
                <NotificationTime date={item.publishedAt} />
              </div>
            </li>
          ))}
        </ul>
      </section>
      <ConfirmationModal
        isOpen={notificationToDelete !== null}
        onClose={() => setNotificationToDelete(null)}
        onConfirm={handleDelete}
        message={notificationToDelete ? `¿Querés eliminar la notificación «${notificationToDelete.title}»?` : undefined}
        confirmLabel={deleting ? "Eliminando…" : "Eliminar"}
        isPending={deleting}
        error={deleteError}
      />
    </section>
  );
}
