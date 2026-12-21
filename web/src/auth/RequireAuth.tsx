import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import type { Rol } from '../lib/types';

export function RequireAuth() {
  const { loading, perfil } = useAuth();
  if (loading) return <div className="p-6 text-secundario">Cargando…</div>;
  if (!perfil) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function RequireRole({ roles }: { roles: Rol[] }) {
  const { perfil } = useAuth();
  if (perfil && !roles.includes(perfil.rol)) return <Navigate to="/" replace />;
  return <Outlet />;
}
