// src/lib/socket.js
import { io } from 'socket.io-client';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL?.replace(/\/api\/.*$/, '') ||
  (typeof window !== 'undefined' ? window.location.origin : undefined);

let socket = null;
let refCount = 0;

/**
 * Get or create the singleton socket.
 * Pass the JWT; if it changed since the last call, the socket reconnects.
 */
export function getSocket(token) {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });
  }

  if (token && (!socket.auth || socket.auth.token !== token)) {
    socket.auth = { token };
    if (socket.connected) {
      // Token changed — force a reconnect so the handshake re-authenticates
      socket.disconnect();
      socket.connect();
    }
  }

  return socket;
}

export function acquireSocket(token) {
  const s = getSocket(token);
  refCount += 1;
  if (!s.connected && !s.active) s.connect();
  return s;
}

export function releaseSocket() {
  refCount = Math.max(0, refCount - 1);
  if (refCount === 0 && socket?.connected) {
    socket.disconnect();
  }
}
