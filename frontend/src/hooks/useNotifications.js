import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as notifApi from '../api/endpoints/notifications';
import { unwrap } from '../api/types';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { qk } from '../api/queryKeys';
import { extractPaginated } from './queries/_pagination';

/* ── Paginated inbox list ─────────────────────────────────────── */
export function useNotifications(params) {
  const token = useAuthStore((s) => s.accessToken);

  return useQuery({
    queryKey: qk.notifications(params || {}),
    queryFn: async () => {
      const res = await notifApi.listNotifications(params);
      return extractPaginated(res);
    },
    enabled: Boolean(token),
  });
}

/* ── Unread count (also updated live via WS) ──────────────────── */
export function useUnreadCount({ refetchInterval = 60_000 } = {}) {
  const token = useAuthStore((s) => s.accessToken);
  const setUnread = useNotificationStore((s) => s.setUnread);

  return useQuery({
    queryKey: qk.unreadCount(),
    queryFn: async () => {
      const data = unwrap(await notifApi.getUnreadCount());
      const value = data?.unread ?? data?.count ?? 0;
      setUnread(value);
      return data;
    },
    enabled: Boolean(token),
    refetchInterval,
  });
}

/* ── Mark one ─────────────────────────────────────────────────── */
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => notifApi.markRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: qk.unreadCount() });
    },
  });
}

/* ── Mark all ─────────────────────────────────────────────────── */
export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => notifApi.markAllRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: qk.unreadCount() });
    },
  });
}