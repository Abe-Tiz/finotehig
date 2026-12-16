import { Navigate, Outlet } from 'react-router-dom';
import { useHasPermission, useHasRole } from '../../hooks/usePermission';

export function ReportAccessRoute() {
  const hasPermission = useHasPermission();
  const hasRole = useHasRole();
  if (!hasPermission('report.read') && !hasRole('admin')) {
    return <Navigate to="/app/dashboard" replace />;
  }
  return <Outlet />;
}
