import { useAuthStore } from '../store/authStore';

export function useHasPermission() {
  const perms = useAuthStore((s) => s.permissions);
  return (code) => perms.includes('*') || perms.includes(code);
}

export function useHasRole() {
  const roles = useAuthStore((s) => s.roles);
  return (role) => {
    if (Array.isArray(role)) return role.some((r) => roles.includes(r));
    return roles.includes(role);
  };
}