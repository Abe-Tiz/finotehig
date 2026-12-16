import { useAuthStore } from '../store/authStore';
import { useHasPermission, useHasRole } from './usePermission';

export function useAuth() {
  const store = useAuthStore();
  const has = useHasPermission();
  const hasRole = useHasRole();

  return {
    ...store,
    isAuthenticated: Boolean(store.accessToken),
    has,
    hasRole,
  };
}