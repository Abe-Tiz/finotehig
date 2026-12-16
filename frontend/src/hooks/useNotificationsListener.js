import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '../socket/socket';
import { SERVER_EVENTS, CLIENT_EVENTS } from '../socket/events';
import { useNotificationStore } from '../store/notificationStore';
import { debug } from '../lib/debug';

const log = debug('notifications');

/**
 * Subscribe to the socket's notification channel.
 * - Increments the unread counter locally
 * - Refetches the notification list and unread count
 *
 * Call once per platform shell (PlatformLayout).
 */
export function useSocketSubscription() {
  const qc = useQueryClient();
  const { incrementUnread, pushLatest } = useNotificationStore();

  useEffect(() => {
    const s = getSocket();
    if (!s) return;

    const onNew = (n) => {
      log.info('notification:new', n?._id || n?.id, n?.title);
      incrementUnread();
      pushLatest(n);
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    };

    const onConnect = () => {
      log.info('subscribing to notifications channel');
      s.emit(CLIENT_EVENTS.NOTIF_SUBSCRIBE);
    };

    if (s.connected) onConnect();
    s.on('connect', onConnect);
    s.on(SERVER_EVENTS.NOTIF_NEW, onNew);

    return () => {
      s.off('connect', onConnect);
      s.off(SERVER_EVENTS.NOTIF_NEW, onNew);
    };
  }, [incrementUnread, pushLatest, qc]);
}