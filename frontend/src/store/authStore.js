import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { decodeJwt } from '../lib/jwt';

/**
 * Returns true if the JWT is missing, malformed, or past its exp claim.
 */
function isTokenExpired(token) {
  if (!token) return true;
  const payload = decodeJwt(token);
  if (!payload?.exp) return true;
  return payload.exp * 1000 <= Date.now();
}

export const useAuthStore = create(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      roles: [],
      permissions: [],

      setSession: ({ access_token, refresh_token, user, roles, permissions }) =>
        set({
          accessToken: access_token,
          refreshToken: refresh_token,
          user,
          roles: roles || [],
          permissions: permissions || [],
        }),

      setTokens: ({ access_token, refresh_token }) => {
        const payload = decodeJwt(access_token);
        set((s) => ({
          accessToken: access_token,
          refreshToken: refresh_token,
          roles: payload?.roles ?? s.roles,
          permissions: payload?.permissions ?? s.permissions,
        }));
      },

      setUser: (user) => set({ user }),

      setPermissions: (permissions) =>
        set({ permissions: Array.isArray(permissions) ? permissions : [] }),

      clear: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          roles: [],
          permissions: [],
        }),

      isAuthenticated: () => Boolean(get().accessToken),

      /** Milliseconds until the access token expires. Negative if already dead. */
      msUntilExpiry: () => {
        const { accessToken } = get();
        if (!accessToken) return -1;
        const payload = decodeJwt(accessToken);
        if (!payload?.exp) return -1;
        return payload.exp * 1000 - Date.now();
      },

      /** Boot-time validation — call from route guards if you want. */
      validateSession: () => {
        const { accessToken, clear } = get();
        if (isTokenExpired(accessToken)) {
          clear();
          return false;
        }
        return true;
      },
    }),
    {
      name: 'cfh-auth',
      partialize: (s) => ({
        accessToken: s.accessToken,
        refreshToken: s.refreshToken,
        user: s.user,
        roles: s.roles,
        permissions: s.permissions,
      }),
      // Runs after localStorage is read, BEFORE React renders.
      // Drops stale sessions synchronously so the dashboard never flashes.
      onRehydrateStorage: () => (state) => {
        if (state && isTokenExpired(state.accessToken)) {
          state.accessToken = null;
          state.refreshToken = null;
          state.user = null;
          state.roles = [];
          state.permissions = [];
        }
      },
    }
  )
);

// Re-export for reuse in the axios interceptor.
export { isTokenExpired };