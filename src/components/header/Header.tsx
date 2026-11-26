import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import menuOpen from "../../assets/menu.png";
import menuClose from "../../assets/close.png";
import logo from "../../assets/icon.png";
import type { RecentNotification } from "../../server/server";
import LogoutModal from "../logoutModal/LogoutModal";
import NotificationDetail, { NotificationTime } from "../notifications/NotificationDetail";
import type { useNotifications } from "../notifications/useNotifications";
import "./Header.scss";

interface HeaderProps {
  role: string;
  notifications: ReturnType<typeof useNotifications>;
  logout: () => void;
}

interface DetailState {
  item: RecentNotification;
  description?: string;
  error?: string;
}

export default function Header({ role, notifications, logout }: HeaderProps) {
  const [panel, setPanel] = useState<"navigation" | "notifications" | null>(null);
  const [showLogout, setShowLogout] = useState(false);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const bellButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { items, error, refresh, openNotification } = notifications;
  const unread = items?.filter((item) => !item.read).length ?? 0;
  const bellLabel = unread === 1 ? "Notificaciones, 1 sin leer" : `Notificaciones, ${unread} sin leer`;

  function toggleNotifications() {
    if (panel === "notifications") {
      setPanel(null);
      return;
    }
    setPanel("notifications");
    void refresh();
  }

  async function showNotification(item: RecentNotification) {
    const selection = { item };
    setPanel(null);
    setDetail(selection);
    try {
      const { description } = await openNotification(item.id);
      setDetail((current) => current === selection ? { item, description } : current);
    } catch (error) {
      setDetail((current) => current === selection ? { item, error: (error as Error).message } : current);
      void refresh();
    }
  }

  function closeDetail() {
    setDetail(null);
    bellButton.current?.focus();
  }

  return (
    <header className="header" onKeyDown={(event) => {
      if (event.key !== "Escape" || !panel) return;
      setPanel(null);
      (panel === "navigation" ? menuButton : bellButton).current?.focus();
    }}>
      <div className="navbar">
        <img src={logo} alt="Logo" className="logo" />
        <div className="navbar__actions">
          <button
            ref={bellButton}
            type="button"
            className={unread ? "navbar__button navbar__bell--unread" : "navbar__button"}
            aria-label={unread ? bellLabel : "Notificaciones"}
            aria-expanded={panel === "notifications"}
            aria-controls="navbar-notifications"
            onClick={toggleNotifications}
          >
            <svg className="navbar__bell-icon" width="30" height="30" viewBox="0 0 24 24"
              strokeWidth="1" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
              <path d="M9.75 19.5h4.5a2.25 2.25 0 0 1-4.5 0Z" />
            </svg>
            {unread > 0 && <span className="navbar__badge">{unread}</span>}
          </button>
          <button
            ref={menuButton}
            type="button"
            className="navbar__button"
            aria-label={panel === "navigation" ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={panel === "navigation"}
            aria-controls="navbar-navigation"
            onClick={() => setPanel(panel === "navigation" ? null : "navigation")}
          >
            <img src={panel === "navigation" ? menuClose : menuOpen} alt="" />
          </button>
        </div>
      </div>

      {panel && <div className="ocultable-black" aria-hidden="true" onClick={() => setPanel(null)} />}

      <nav id="navbar-navigation" className="ocultable-list" aria-label="Menú principal" hidden={panel !== "navigation"}>
        {role === "admin" && (
          <>
            <Link to="/admin" onClick={() => setPanel(null)}>Administrar usuarios</Link>
            <Link to="/admin/notifications" onClick={() => setPanel(null)}>Notificaciones</Link>
          </>
        )}
        <Link to="/graph" onClick={() => setPanel(null)}>Espectro</Link>
        <Link to="/monitoring" onClick={() => setPanel(null)}>Monitoria</Link>
        <Link to="/suscribers" onClick={() => setPanel(null)}>Abonados</Link>
        <button type="button" className="ocultable-list__close" onClick={() => {
          setPanel(null);
          setShowLogout(true);
        }}>Cerrar sesión</button>
      </nav>

      <section id="navbar-notifications" className="ocultable-list" aria-label="Notificaciones recientes" hidden={panel !== "notifications"}>
        {panel === "notifications" && (
          <>
            {error && <p className="navbar__notification-error" role="status">{error}</p>}
            {!items && !error && <p role="status">Cargando notificaciones…</p>}
            {!error && items?.length === 0 && <p>No hay notificaciones de los últimos 7 días</p>}
            {!!items?.length && (
              <ul className="navbar__notification-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={item.read ? "navbar__notification" : "navbar__notification navbar__notification--unread"}
                      onClick={() => void showNotification(item)}
                    >
                      <span className="navbar__notification-title">{item.title}</span>
                      <span className="navbar__notification-meta">
                        <NotificationTime date={item.publishedAt} />
                        {!item.read && <span>Sin leer</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <LogoutModal isOpen={showLogout} onClose={() => setShowLogout(false)} onConfirm={logout} />
      {detail && <NotificationDetail {...detail} onClose={closeDetail} />}
    </header>
  );
}
