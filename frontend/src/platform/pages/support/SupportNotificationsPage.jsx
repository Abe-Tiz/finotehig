import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import * as aApi from '../../../api/endpoints/admin';
import { unwrap } from '../../../api/types';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Pagination } from '../../../shared/components/ui/Pagination';
import { debug } from '../../../lib/debug';

const log = debug('notifications');

export default function SupportNotificationsPage() {
  const [filters, setFilters] = useState({ page: 1, page_size: 20 });

  useEffect(() => { log.info('mounted', filters); }, [filters]);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-notifications', filters],
    queryFn: async () => {
      log.info('fetching notifications', filters);
      const res = await aApi.getAllNotifications(filters);
      const body = unwrap(res);
      log.info('received', Array.isArray(body) ? body.length : 0, 'rows');
      return body;
    },
  });

  const items = Array.isArray(data) ? data : data?.items || [];
  const meta = data?.meta?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
          <Bell size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Notifications</h1>
          <p className="text-sm text-ink-500">All platform notifications.</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : items.length === 0 ? (
          <div className="p-10"><EmptyState title="No notifications" /></div>
        ) : (
          <ul className="divide-y divide-ink-200">
            {items.map((n) => (
              <li key={n._id} className="px-5 py-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="text-sm font-medium text-navy-900">{n.title}</div>
                    <div className="text-xs text-ink-500 mt-0.5">{n.body}</div>
                    <div className="text-xs text-ink-500 mt-1">
                      {n.template_code} · channel: {n.channel}
                    </div>
                  </div>
                  <div className="text-xs text-ink-500 whitespace-nowrap ml-4">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {meta && meta.total_pages > 1 && (
        <Pagination
          page={meta.page}
          totalPages={meta.total_pages}
          onChange={(p) => setFilters((f) => ({ ...f, page: p }))}
        />
      )}
    </div>
  );
}