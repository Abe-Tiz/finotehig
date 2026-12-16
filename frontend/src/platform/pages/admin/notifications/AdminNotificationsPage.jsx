import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react';
import { useAdminNotifications } from '../../../../hooks/queries/useAdminQuery';
import { DataTable } from '../../../../shared/components/ui/DataTable';

export default function AdminNotificationsPage() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({
    page: 1,
    page_size: 20,
  });

  const { data, isLoading } = useAdminNotifications(filters);

  const items = data?.items || [];
  const meta  = data?.meta?.pagination || {};
  const totalPages  = meta.total_pages || 1;
  const currentPage = meta.page || filters.page || 1;

  // DEBUG — remove after verifying
  useEffect(() => {
    console.group?.('[notifications] debug');
    console.log('filters →', filters);
    console.log('items length →', items.length);
    console.log('pagination →', meta);
    console.log('totalPages →', totalPages);
    console.groupEnd?.();
  }, [filters, items.length, meta, totalPages]);

  const set = (k, v) =>
    setFilters((f) => ({ ...f, [k]: v, page: k === 'page' ? v : 1 }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center shrink-0">
          <Bell size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('adminNotifications.title')}</h1>
          <p className="text-sm text-ink-500">{t('adminNotifications.subtitle')}</p>
        </div>
      </div>

      <DataTable
        rows={items}
        loading={isLoading}
        serverSide
        searchable
        searchPlaceholder={t('adminNotifications.search_placeholder')}
        filters={[
          { key: 'channel', label: t('adminNotifications.channel'), options: ['in_app', 'email', 'sms'].map((value) => ({ value, label: t(`adminNotifications.channels.${value}`) })) },
        ]}
        columns={[
          {
            key: 'created_at',
            label: t('adminNotifications.when'),
            sortable: true,
            render: (r) => (
              <span className="text-ink-600 whitespace-nowrap">
                {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
              </span>
            ),
          },
          { key: 'title', label: t('common.title'), sortable: true },
          {
            key: 'body',
            label: t('adminNotifications.message'),
            className: 'max-w-[300px] truncate',
          },
          { key: 'template_code', label: t('adminNotifications.template') },
          { key: 'channel', label: t('adminNotifications.channel'), render: (r) => t(`adminNotifications.channels.${r.channel}`, { defaultValue: r.channel }) },
        ]}
        page={currentPage}
        pageSize={filters.page_size}
        totalPages={totalPages}
        onPageChange={(p) => set('page', p)}
        onSearchChange={(q) => set('search', q)}
        onFilterChange={(k, v) => set(k, v)}
        mobilePrimaryKey="title"
        initialSortKey="created_at"
        initialSortDir="desc"
      />
    </div>
  );
}
