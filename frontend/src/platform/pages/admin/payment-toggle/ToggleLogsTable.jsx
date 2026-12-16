import { useTranslation } from 'react-i18next';
import { useToggleLogs } from '../../../../hooks/queries/useAdminQuery';
import { DataTable } from '../../../../shared/components/ui/DataTable';

export function ToggleLogsTable() {
  const { t } = useTranslation();
  const { data, isLoading } = useToggleLogs({ limit: 50 });
  const rows = Array.isArray(data) ? data : data?.items || [];

  return (
    <DataTable
      rows={rows}
      loading={isLoading}
      searchable
      searchPlaceholder={t('paymentToggle.search_reason')}
      columns={[
        {
          key: 'created_at',
          label: t('paymentToggle.timestamp'),
          sortable: true,
          render: (r) => (
            <span className="text-slate-600 text-xs whitespace-nowrap font-mono">
              {new Date(r.created_at || r.at || Date.now()).toLocaleString()}
            </span>
          ),
        },
        {
          key: 'new_value',
          label: t('paymentToggle.result'),
          render: (r) => {
            const isEnabled = r.new_value === true || r.enabled === true;
            return (
              <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                isEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}>
                {t(isEnabled ? 'paymentToggle.turned_on_action' : 'paymentToggle.turned_off_action')}
              </span>
            );
          },
        },
        {
          key: 'scope',
          label: t('paymentToggle.control'),
          render: (r) => <span className="text-xs font-semibold text-slate-600 capitalize">{r.scope === 'wallet' ? t('paymentToggle.wallet_log') : (r.scope || 'global').replaceAll('_', ' ')}</span>,
        },
        { 
          key: 'reason', 
          label: t('paymentToggle.reason'),
          render: (r) => <span className="text-sm text-slate-700 line-clamp-1">{r.reason}</span> 
        },
        {
          key: 'changed_by',
          label: t('paymentToggle.admin'),
          render: (r) => <span className="text-xs text-slate-500 font-medium">{r.changed_by ? r.changed_by.slice(0, 8) + '...' : 'System'}</span>,
        },
      ]}
      mobilePrimaryKey="reason"
      initialSortKey="created_at"
      initialSortDir="desc"
      emptyStateMessage={t('paymentToggle.no_logs')}
    />
  );
}
