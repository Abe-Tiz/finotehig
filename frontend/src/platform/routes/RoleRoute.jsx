import { Navigate, Outlet } from 'react-router-dom';
import { useHasRole } from '../../hooks/usePermission';

export function RoleRoute({ role }) {
  const has = useHasRole();
  if (!has(role)) return <Navigate to="/app/dashboard" replace />;
  return <Outlet />;
}