import { Navigate } from "react-router-dom";
import { useEffect, useState, type ReactNode } from "react";
import { getRole } from "../../server/server";

type ProtectedRouteProps = {
  children: (role: string) => ReactNode;
};

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const token = localStorage.getItem("token");
  const [session, setSession] = useState<{ token: string | null; role: string | null }>();

  useEffect(() => {
    let active = true;
    getRole(token).then((role) => {
      if (active) setSession({ token, role });
    });
    return () => { active = false; };
  }, [token]);

  if (!token) return <Navigate to="/" replace />;
  if (session?.token !== token) return <p>Verificando...</p>;
  if (!session.role) return <Navigate to="/" replace />;
  return children(session.role);
};
