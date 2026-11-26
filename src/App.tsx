import './App.scss'
import { useCallback, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useOutletContext } from "react-router-dom";
import { Login } from './components/login/Login'
import { ProtectedRoute } from './components/ProtectedRoute/ProtectedRoute';
import Capturer from './components/capturer/Capturer';
import { Verification } from './components/verification/Verification';
import Header from './components/header/Header';
import AdminPanel from './components/admin/AdminPanel';
import AdminNotifications from './components/admin/AdminNotifications';
import { useNotifications } from './components/notifications/useNotifications';
import { Toaster } from "react-hot-toast";
import Monitoring from './components/monitoring/Monitoring';
import Suscribers from './components/suscribers/Suscribers';

export type PrivateLayoutContext = {
  role: string;
  refreshNotifications: () => void;
};

function AuthenticatedLayout({ role }: { role: string }) {
  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    window.location.href = "/";
  }, []);
  const notifications = useNotifications(logout);

  return (
    <>
      <Header role={role} notifications={notifications} logout={logout} />
      <Outlet context={{ role, refreshNotifications: () => void notifications.refresh(true) } satisfies PrivateLayoutContext} />
    </>
  );
}

function PrivateLayout() {
  return <ProtectedRoute>{(role) => <AuthenticatedLayout role={role} />}</ProtectedRoute>;
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { role } = useOutletContext<PrivateLayoutContext>();
  return role === "admin" ? children : <Navigate to="/graph" replace />;
}

function App() {
  return (
    <>
      <Toaster position="bottom-center" />

      <BrowserRouter>
        <Routes>

          {/* Públicas */}
          <Route
            path="/"
            element={
              <Verification>
                <Login />
              </Verification>
            }
          />

          {/* Privadas */}
          <Route element={<PrivateLayout />}>
            <Route path="/graph" element={<Capturer />} />
            <Route path="/monitoring" element={<Monitoring />} />
            <Route path="/suscribers" element={<Suscribers />} />
            <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/notifications" element={<AdminRoute><AdminNotifications /></AdminRoute>} />
          </Route>

          {/* fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
