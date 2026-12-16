import { useState } from 'react';
import { Bell, Inbox, MailOpen, CheckCheck } from 'lucide-react';
import { useNotifications, useUnreadCount, useMarkAllRead } from '../../../hooks/useNotifications';
import { NotificationItem } from '../../layouts/components/NotificationItem'; // Adjusted path
import Spinner from '../../../shared/components/ui/Spinner';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';
import { useNotificationStore } from '../../../store/notificationStore';

const TABS = [
  { id: 'all',    label: 'All Notifications', icon: Inbox },
  { id: 'unread', label: 'Unread',            icon: MailOpen },
];

export default function NotificationsPage() {
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { unread } = useNotificationStore();
  useUnreadCount();
  const markAll = useMarkAllRead();

  // Fetch full list with pagination
  const { data, isLoading, isFetching } = useNotifications({
    page,
    page_size: pageSize,
    ...(tab === 'unread' ? { unread: true } : {}),
  });

  const items = data?.items || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize) || 1;

  const handleMarkAll = async () => {
    await markAll.mutateAsync();
  };

  return (
    <div className="space-y-6 max-w-[1000px] mx-auto">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-brand-50 flex items-center justify-center">
            <Bell size={24} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Notifications</h1>
            <p className="text-sm text-ink-500">All your alerts across In-App, Email, SMS, & Telegram.</p>
          </div>
        </div>
        
        {unread > 0 && (
          <Button 
            onClick={handleMarkAll} 
            disabled={markAll.isPending}
            className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm"
          >
            <CheckCheck size={16} className="mr-2" /> 
            {markAll.isPending ? 'Marking...' : 'Mark All Read'}
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-ink-200 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id); setPage(1); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
              tab === t.id 
                ? 'bg-navy-900 text-white shadow-sm' 
                : 'bg-white text-ink-600 hover:bg-ink-50 border border-ink-200'
            }`}
          >
            <t.icon size={16} />
            {t.label}
            {t.id === 'unread' && unread > 0 && (
              <span className={`ml-1 px-1.5 rounded-full text-[10px] ${tab === t.id ? 'bg-white/20' : 'bg-brand-100 text-brand-700'}`}>
                {unread}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex justify-center"><Spinner /></div>
        ) : items.length === 0 ? (
          <div className="p-12">
            <EmptyState
              title={tab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              description="When you receive alerts, they will appear here."
            />
          </div>
        ) : (
          <div className="divide-y divide-ink-100">
            {items.map((n) => (
              <NotificationItem
                key={n._id || n.id}
                n={n}
              />
            ))}
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button 
            variant="ghost" 
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1 || isFetching}
            className="border border-ink-200"
          >
            Previous
          </Button>
          <span className="text-sm font-medium text-ink-500">
            Page {page} of {totalPages}
          </span>
          <Button 
            variant="ghost" 
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || isFetching}
            className="border border-ink-200"
          >
            Next
          </Button>
        </div>
      )}

    </div>
  );
}