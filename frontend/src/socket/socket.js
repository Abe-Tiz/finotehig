import { io } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';

let socket = null;

function resolveWsUrl() {
  const configured =
    import.meta.env.VITE_WS_URL ||
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL?.replace(/\/api\/.*$/, '');
  return (configured || window.location.origin).replace(/\/$/, '');
}

export function connectSocket() {
  if (socket) return socket;

  const token = useAuthStore.getState().accessToken;
  if (!token) {
    // eslint-disable-next-line no-console
    console.info('[socket] skipped — no auth token');
    return null;
  }

  // eslint-disable-next-line no-console
  console.info('[socket] connecting with transports=[polling]');

  socket = io(resolveWsUrl(), {
    auth: { token },
    transports: ['polling', 'websocket'],
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 8000,
    reconnectionAttempts: 8,
    timeout: 10000,
  });

  socket.on('connect', () => {
    // eslint-disable-next-line no-console
    console.info('[socket] connected id=', socket.id);
    if (typeof window !== 'undefined') window.__cfh_socket = socket;
  });

  socket.on('disconnect', (reason) => {
    // eslint-disable-next-line no-console
    console.info('[socket] disconnected:', reason);
  });

  socket.on('connect_error', (err) => {
    // eslint-disable-next-line no-console
    console.warn('[socket] connect_error:', err?.message);
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
    if (typeof window !== 'undefined') delete window.__cfh_socket;
  }
}
