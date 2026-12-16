import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Inbox, MailOpen } from 'lucide-react';
import { useNotifications, useUnreadCount, useMarkAllRead } from '../../../hooks/useNotifications';
import { useNotificationStore } from '../../../store/notificationStore';
import NotificationItem from './NotificationItem'; 
import Spinner from '../../../shared/components/ui/Spinner';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { debug } from '../../../lib/debug';

const log = debug('notifications');

const TABS = [
  { id: 'unread', label: 'appShell.unread', icon: MailOpen },
  { id: 'all',    label: 'appShell.all',    icon: Inbox },
];

export function NotificationsBell() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('unread');
  const wrapperRef = useRef(null);

  const { unread } = useNotificationStore();
  useUnreadCount();

  // Only fetch list when popover is open
  const params = open
    ? { page: 1, page_size: 20, ...(tab === 'unread' ? { unread: true } : {}) }
    : null;

  const { data, isLoading } = useNotifications(params);
  const items = data?.items || [];
  const markAll = useMarkAllRead();

  // Close on outside click / ESC
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('touchstart', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('touchstart', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleMarkAll = async () => {
    log.info('marking all as read');
    try {
      await markAll.mutateAsync();
    } catch (e) {
      log.err('mark all failed', e);
    }
  };

  return (
    <div className="relative" ref={wrapperRef}>
      {/* Bell */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-md text-slate-600 hover:bg-slate-100 active:bg-slate-200 transition-colors"
        aria-label={t('appShell.notifications', 'Notifications')}
        title={t('appShell.notifications', 'Notifications')}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {/* Popover */}
      {open && (
        <div
          className="absolute right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-xl z-50 w-[calc(100vw-1rem)] max-w-[380px] sm:w-[380px] overflow-hidden"
          role="menu"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
            <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
              {t('appShell.notifications', 'Notifications')}
              {unread > 0 && (
                <span className="bg-brand-100 text-brand-700 text-[10px] px-2 py-0.5 rounded-full font-bold">
                  {t('appShell.new_count', { count: unread })}
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                disabled={markAll.isPending}
                className="text-xs font-bold text-brand-700 hover:text-brand-700 disabled:opacity-50 inline-flex items-center gap-1 transition-colors"
              >
                <CheckCheck size={14} />
                {markAll.isPending ? t('appShell.marking', 'Marking…') : t('appShell.mark_all_read', 'Mark all read')}
              </button>
            )}
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-1 px-3 pt-3 pb-2 border-b border-slate-100">
            {TABS.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setTab(tabItem.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  tab === tabItem.id 
                    ? 'bg-brand-500 text-white shadow-sm' 
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <tabItem.icon size={14} />
                {t(tabItem.label)}
                {tabItem.id === 'unread' && unread > 0 && (
                  <span
                    className={`ml-1 px-1.5 rounded-full text-[10px] font-extrabold ${
                      tab === 'unread'
                        ? 'bg-white/25 text-white'
                        : 'bg-brand-100 text-brand-700'
                    }`}
                  >
                    {unread}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* List */}
          <div className="max-h-[420px] overflow-y-auto">
            {isLoading ? (
              <div className="p-8 flex items-center justify-center">
                <Spinner />
              </div>
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title={tab === 'unread' ? t('appShell.no_unread', 'No unread notifications') : t('appShell.no_notifications', 'No notifications yet')}
                  description={tab === 'unread' ? t('appShell.caught_up', 'You are all caught up.') : undefined}
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((n) => (
                  <NotificationItem
                    key={n._id || n.id}
                    n={n}
                    onNavigate={() => setOpen(false)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 p-2 bg-slate-50">
            <Link
              to="/app/notifications"
              onClick={() => setOpen(false)}
              title={t('appShell.view_all_notifications', 'View all notifications')}
              className="block text-center text-xs font-bold text-brand-700 hover:text-brand-700 py-2 rounded-lg hover:bg-white transition-colors"
            >
              {t('appShell.view_all_notifications', 'View all notifications')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationsBell;
