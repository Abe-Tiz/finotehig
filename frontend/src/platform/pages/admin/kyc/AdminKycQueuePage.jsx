import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IdCard, User } from 'lucide-react';
import { usePendingKyc } from '../../../../hooks/queries/useKycQuery';
import { DataTable } from '../../../../shared/components/ui/DataTable';
import { Button } from '../../../../shared/components/ui/Button';
import { KycReviewDrawer } from './KycReviewDrawer';
import { debug } from '../../../../lib/debug';

const log = debug('kyc-queue');

export default function AdminKycQueuePage() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({
    page: 1,
    page_size: 20,
    status: 'pending',
  });
  const [selected, setSelected] = useState(null);

  const { data, isLoading, isFetching } = usePendingKyc(filters);

  const items = data?.items || [];
  const meta  = data?.meta?.pagination || {};
  const totalPages  = meta.total_pages || 1;
  const currentPage = meta.page || filters.page || 1;

  useEffect(() => {
    console.group?.('[kyc-queue] render');
    console.log('filters →', filters);
    console.log('isLoading →', isLoading, '| isFetching →', isFetching);
    console.log('items length →', items.length);
    console.log('pagination →', meta);
    console.groupEnd?.();
  }, [filters, isLoading, isFetching, items.length, meta]);

  const set = (k, v) =>
    setFilters((f) => ({ ...f, [k]: v, page: k === 'page' ? v : 1 }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-warning-50 flex items-center justify-center shrink-0">
          <IdCard size={20} className="text-warning-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('adminKyc.title')}</h1>
          <p className="text-sm text-ink-500">
            {t('adminKyc.subtitle')}
          </p>
        </div>
      </div>

      <DataTable
        rows={items}
        loading={isLoading}
        serverSide
        searchable
        searchPlaceholder={t('adminKyc.search_placeholder')}
        filters={[
          { key: 'status', label: t('common.status'), options: ['pending', 'approved', 'rejected', 'all'].map((value) => ({ value, label: t(`adminKyc.status.${value}`) })) },
        ]}
        columns={[
          {
            key: 'created_at',
            label: t('adminKyc.submitted'),
            sortable: true,
            render: (r) => (
              <span className="text-ink-600 whitespace-nowrap">
                {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
              </span>
            ),
          },
          {
            key: 'owner_name',
            label: t('common.user'),
            render: (r) => (
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-navy-100 flex items-center justify-center text-navy-800 text-xs font-semibold">
                  <User size={12} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-navy-900 truncate">
                    {r.owner_name || r.user_id || '—'}
                  </div>
                  {r.owner_email && (
                    <div className="text-xs text-ink-500 truncate">{r.owner_email}</div>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: 'user_type',
            label: t('adminKyc.user_type'),
            render: (r) => (
              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                r.user_type === 'lawyer' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-slate-100 text-slate-700'
              }`}>
                {t(`adminKyc.user_type_values.${r.user_type}`, { defaultValue: r.user_type === 'lawyer' ? t('adminKyc.advocate') : r.user_type === 'business' ? t('adminKyc.business') : t('adminKyc.client') })}
              </span>
            ),
          },
          { key: 'document_type', label: t('adminKyc.document_type') },
          { key: 'document_number', label: t('adminKyc.document_number') },
          {
            key: 'status',
            label: t('common.status'),
            render: (r) => (
              <span className={r.status === 'approved' ? 'chip-closed'
                : r.status === 'rejected' ? 'chip-archived' : 'chip-hold'}>
                {t(`adminKyc.status.${r.status}`, { defaultValue: r.status })}
              </span>
            ),
          },
        ]}
        page={currentPage}
        pageSize={filters.page_size}
        totalPages={totalPages}
        onPageChange={(p) => set('page', p)}
        onSearchChange={(q) => set('search', q)}
        onFilterChange={(k, v) => set(k, v)}
        mobilePrimaryKey="owner_name"
        rowActions={(r) => (
            <Button size="sm" variant="ghost" title={t('adminKyc.review_help')} onClick={() => { log.info('open review', r._id); setSelected(r); }}>
            {t('common.review')}
          </Button>
        )}
      />

      <KycReviewDrawer kyc={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
