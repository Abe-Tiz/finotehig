import { Navigate, Outlet } from 'react-router-dom';
import { useHasPermission } from '../../hooks/usePermission';

export function PermissionRoute({ code }) {
  const has = useHasPermission();
  if (!has(code)) return <Navigate to="/app/dashboard" replace />;
  return <Outlet />;
}