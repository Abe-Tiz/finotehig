import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { ApiError } from './types';

const BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const api = axios.create({
  baseURL: BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

/* ─── Request interceptor ─── */
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;

  const lang = localStorage.getItem('cfh-lang');
  if (lang) config.headers['Accept-Language'] = lang;

  config.headers['X-Request-ID'] =
    config.headers['X-Request-ID'] ||
    (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

  return config;
});

/* ─── Force-logout helper (idempotent) ─── */
let forcingLogout = false;

function forceLogout(reason = 'Your session expired. Please sign in again.') {
  if (forcingLogout) return;
  forcingLogout = true;

  // 1. Kill the socket so we don't leak connections
  import('../socket/socket')
    .then(({ disconnectSocket }) => {
      try { disconnectSocket(); } catch { /* already dead */ }
    })
    .catch(() => { /* socket module may not exist yet */ });

  // 2. Wipe auth state
  useAuthStore.getState().clear();

  // 3. Stash the toast message so LoginPage can pick it up after redirect
  try {
    sessionStorage.setItem('cfh-logout-reason', reason);
  } catch { /* private mode — ignore */ }

  // 4. Full page reload → cleans React Query cache, sockets, timers, everything
  const { pathname, search } = window.location;
  if (!pathname.startsWith('/login')) {
    const next = encodeURIComponent(pathname + search);
    window.location.replace(`/login?expired=1&next=${next}`);
  } else {
    forcingLogout = false; // already on login — allow future attempts
  }
}

/* ─── Response interceptor ─── */
api.interceptors.response.use(
  (res) => res,
  (error) => {
     console.error('[api] request failed:', {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
      code: error.code,
    });
    
    const cfg = error.config || {};
    const status = error.response?.status;
    const body = error.response?.data;

    // Auth endpoints (login, register, refresh, password reset) legitimately
    // return 401 for bad credentials — do NOT force-logout on those.
    const isAuthEndpoint = /\/(auth|login|register|refresh|password)/i.test(
      cfg.url || ''
    );
    const isOnApp = window.location.pathname.startsWith('/app');

    if (status === 401 && !isAuthEndpoint && isOnApp) {
      forceLogout(
        body?.error?.code === 'token_expired'
          ? 'Your session expired. Please sign in again.'
          : 'You are no longer authenticated. Please sign in again.'
      );
      // Never resolve — page is unloading. Keeps React Query quiet.
      return new Promise(() => {});
    }

    // Normalize everything else for callers
    if (body?.error) throw new ApiError(status ?? 500, body.error);
    throw new ApiError(status ?? 500, {
      code: 'internal_error',
      message: error.message || 'Network error',
    });
  }
);
