import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import toast from "react-hot-toast";
import "./AdminPanel.scss";
import {
  deleteOwnKeyReq,
  enabledUsersReq,
  selectMonitoringKeyReq,
  users,
  type AdminPanelData,
  type AdminUser,
} from "../../server/server";
import ConfirmationModal from "../logoutModal/LogoutModal";

const AdminPanel = () => {
  const [keyValue, setKeyValue] = useState("");
  const [search, setSearch] = useState("");
  const [enabledUsers, setEnabledUsers] = useState<AdminUser["id"][]>([]);
  const [panel, setPanel] = useState<AdminPanelData | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const fetched = useRef(false);

  const updatePanel = useCallback((data: AdminPanelData) => {
    setPanel(data);
    setKeyValue(data.key ?? "");
    setEnabledUsers(data.users.filter((user) => user.enabled).map((user) => user.id));
  }, []);

  useEffect(() => {
    if (fetched.current) return;
    fetched.current = true;

    users().then((data) => {
      if (data) updatePanel(data);
    });
  }, [updatePanel]);

  const filteredUsers = useMemo(() => {
    return (panel?.users ?? []).filter((user) =>
      user.username.includes(search.toLowerCase())
    );
  }, [search, panel]);

  const canSave = panel !== null && !!keyValue.trim() && !isUpdating;
  
  const toggleUser = (id: AdminUser["id"]) => {
    setEnabledUsers((prev) =>
      prev.includes(id)
        ? prev.filter((userId) => userId !== id)
        : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    if (!canSave) return;
    setIsUpdating(true);
    try {
      const data = await enabledUsersReq(keyValue, enabledUsers);
      updatePanel(data);
      toast.success(data.message);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSelectMonitoringKey = async (keyId: string) => {
    if (!panel || panel.keyId || isUpdating) return;
    setIsUpdating(true);
    try {
      const selection = await selectMonitoringKeyReq(keyId || null);
      setPanel({ ...panel, ...selection });
      toast.success(keyId ? "Clave de monitoría seleccionada" : "Selección eliminada");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!panel?.keyId || isUpdating) return;
    setIsUpdating(true);
    setDeleteError(null);
    try {
      const data = await deleteOwnKeyReq(panel.keyId);
      updatePanel(data);
      setShowDelete(false);
      toast.success(data.message);
    } catch (error) {
      setDeleteError((error as Error).message);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <section className="admin-panel">
      <div className="admin-card">
          <div className="heading">
            <h1 className="title">Panel admin</h1>
            <p className="description">
              Habilita a los usuarios que pueden acceder a la informacion.
            </p>
          </div>

        <div className="input-group">
          <label htmlFor="admin-key">Ingresar clave</label>
          <div className="key-input-row">
            <input
              id="admin-key"
              type="text"
              placeholder="Ingresá una clave"
              value={keyValue}
              disabled={!panel || isUpdating}
              onChange={(e) => setKeyValue(e.target.value)}
            />
            <button
              type="button"
              className="delete-key-btn"
              aria-label="Eliminar clave propia"
              title="Eliminar clave propia"
              disabled={!panel?.keyId || isUpdating}
              onClick={() => {
                setDeleteError(null);
                setShowDelete(true);
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7" />
              </svg>
            </button>
          </div>
          {panel && !panel.keyId && (
            <>
              <label htmlFor="monitoring-key">Usar otra clave para monitoría</label>
              <select
                id="monitoring-key"
                value={panel.selectedMonitoringKeyId ?? ""}
                disabled={isUpdating || panel.monitoringKeys.length === 0}
                onChange={(e) => handleSelectMonitoringKey(e.target.value)}
              >
                <option value="">
                  {panel.monitoringKeys.length ? "Sin seleccionar" : "No hay claves disponibles"}
                </option>
                {panel.monitoringKeys.map(({ id, username }) => (
                  <option key={id} value={id}>
                    {panel.monitoringKeys.some((key) => key.username === username && key.id !== id)
                      ? `${username} (clave ${id})`
                      : username}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        <div className="admin-panel__list">
          <div className="input-group">
            <label>Buscar usuario</label>

            <input
              type="text"
              placeholder="Buscar por nombre..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="users-list">
            {filteredUsers.map((user) => (
              
              <div className="user-item" key={user.id}
              >
                <div className="user-info">
                  <span>{user.username}</span>
                  <small>{user.role}</small>
                </div>

                <label className="switch">
                  <input
                    type="checkbox"
                    checked={enabledUsers.includes(user.id)}
                    disabled={!canSave}
                    onChange={() => toggleUser(user.id)}
                  />
                  <span className="slider"></span>
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="container-btn">
          <button className="save-btn" onClick={handleSubmit} disabled={!canSave}>
            Guardar datos
          </button>
        </div>
      <ConfirmationModal
        isOpen={showDelete}
        onClose={() => setShowDelete(false)}
        onConfirm={handleDelete}
        message="¿Querés eliminar tu clave? Los técnicos que la tienen asignada van a perder el acceso."
        confirmLabel="Eliminar clave"
        isPending={isUpdating}
        error={deleteError}
      />
    </section>
  );
};

export default AdminPanel;
