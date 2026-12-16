import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

/**
 * Sends /app/dashboard to the correct role-specific dashboard.
 * Imported lazily by platformRoutes.jsx, so a default export is required.
 */
export function DashboardRedirect() {
  const user = useAuthStore((s) => s.user);

  switch (user?.user_type) {
    case 'admin':
      return <Navigate to="/app/admin/dashboard" replace />;
    case 'support':
      return <Navigate to="/app/support/dashboard" replace />;
    case 'moderator':
      return <Navigate to="/app/moderator/dashboard" replace />;
    case 'lawyer':
      return <Navigate to="/app/lawyer/dashboard" replace />;
    case 'customer':
    default:
      return <Navigate to="/app/customer/dashboard" replace />;
  }
}

export default DashboardRedirect;
