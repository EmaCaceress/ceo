import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getRecentNotifications, readNotification, type RecentNotification } from "../../server/server";

const pollInterval = 15_000;

export function useNotifications(logout: () => void) {
  const [items, setItems] = useState<RecentNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const serverTimeOffset = useRef(0);

  const refresh = useCallback(async (replacePending = false) => {
    if (pending.current && !replacePending) return;
    if (!localStorage.getItem("token")) return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;

    try {
      const { notifications, serverTime } = await getRecentNotifications(request.signal);
      if (request.signal.aborted) return;
      serverTimeOffset.current = serverTime - Date.now();
      setItems(notifications.filter((item) => Date.parse(item.expiresAt) > serverTime));
      setError(null);
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        logout();
        return;
      }
      setError((error as Error).message);
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }, [logout]);

  useEffect(() => {
    const update = () => { void refresh(); };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") update();
    };
    update();
    const interval = window.setInterval(update, pollInterval);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh]);

  useEffect(() => {
    if (!items?.length) return;
    const expiresAt = Date.parse(items[items.length - 1].expiresAt);
    const timeout = window.setTimeout(() => {
      const now = Date.now() + serverTimeOffset.current;
      setItems((current) => current?.filter((item) => Date.parse(item.expiresAt) > now) ?? null);
    }, Math.max(0, expiresAt - (Date.now() + serverTimeOffset.current)));
    return () => window.clearTimeout(timeout);
  }, [items]);

  async function openNotification(id: string) {
    const notification = await readNotification(id);
    // Una consulta que empezó antes de guardar la lectura puede traer un estado anterior.
    pending.current?.abort();
    pending.current = null;
    setItems((current) => current?.map((item) => item.id === id ? { ...item, read: true } : item) ?? null);
    return notification;
  }

  return { items, error, refresh, openNotification };
}
