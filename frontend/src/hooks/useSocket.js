import { useEffect } from 'react';
import { connectSocket, disconnectSocket, getSocket } from '../socket/socket';
import { SERVER_EVENTS, CLIENT_EVENTS } from '../socket/events';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';

export function useSocketLifecycle() {
  const token = useAuthStore((s) => s.accessToken);
  const { incrementUnread, pushLatest } = useNotificationStore();

  useEffect(() => {
    // Public site — no token → no socket
    if (!token) {
      disconnectSocket();
      return;
    }

    const s = connectSocket();
    if (!s) return;

    const onConnect = () => {
      s.emit(CLIENT_EVENTS.NOTIF_SUBSCRIBE);
      s.emit(CLIENT_EVENTS.TOGGLE_SUBSCRIBE, {});
    };
    if (s.connected) onConnect();
    s.on('connect', onConnect);

    const onNotif = (n) => { incrementUnread(); pushLatest(n); };
    s.on(SERVER_EVENTS.NOTIF_NEW, onNotif);

    return () => {
      s.off('connect', onConnect);
      s.off(SERVER_EVENTS.NOTIF_NEW, onNotif);
    };
  }, [token, incrementUnread, pushLatest]);

  return getSocket();
}