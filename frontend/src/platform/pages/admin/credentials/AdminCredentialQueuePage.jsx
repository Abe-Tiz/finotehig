import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { useVerifyQueue } from '../../../../hooks/queries/useCredentialsQuery';
import { Card } from '../../../../shared/components/ui/Card';
import { DataTable } from '../../../../shared/components/ui/DataTable';
import { StatusChip } from '../../../../shared/components/ui/StatusChip';
import { Button } from '../../../../shared/components/ui/Button';
import { CredentialReviewModal } from './CredentialReviewModal';

export default function AdminCredentialQueuePage() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({
    page: 1,
    page_size: 20,
    status: 'pending',
    credential_type: '',
    storage_mode: '',
    q: '',
  });
  const [selected, setSelected] = useState(null);

  const { data, isLoading } = useVerifyQueue(filters);
  const items = data?.items ?? [];
  const meta = data?.meta?.pagination ?? {};

  const columns = [
    {
      key: 'owner_name',
      label: t('adminCredentials.lawyer'),
      render: (c) => (
        <div>
          <div className="font-medium text-navy-900">{c.owner_name || c.lawyer_id}</div>
          {c.owner_email && <div className="text-xs text-ink-500">{c.owner_email}</div>}
        </div>
      ),
    },
    { key: 'title', label: t('common.title') },
    { key: 'credential_type', label: t('common.type'), render: (c) => <span className="chip chip-archived capitalize">{t(`adminCredentials.types.${c.credential_type}`, { defaultValue: c.credential_type })}</span> },
    { key: 'issuing_institution', label: t('adminCredentials.issuer') },
    { key: 'storage_mode', label: t('adminCredentials.mode'), render: (c) => <span className="capitalize">{t(`adminCredentials.modes.${c.storage_mode}`, { defaultValue: c.storage_mode })}</span> },
    {
      key: 'verification_status',
      label: t('common.status'),
      render: (c) => <StatusChip status={c.verification_status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
          <ShieldCheck size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('adminCredentials.title')}</h1>
          <p className="text-sm text-ink-500">{t('adminCredentials.subtitle')}</p>
        </div>
      </div>

      <Card>
        <DataTable
          rows={items}
          columns={columns}
          loading={isLoading}
          serverSide
          page={meta.page || filters.page}
          pageSize={meta.page_size || filters.page_size}
          totalPages={meta.total_pages || 1}
          onPageChange={(p) => setFilters({ ...filters, page: p })}
          searchable
          searchPlaceholder={t('adminCredentials.search_placeholder')}
          searchValue={filters.q}
          onSearchChange={(q) => setFilters({ ...filters, q, page: 1 })}
          filters={[
            { key: 'status', label: t('common.all_statuses'), options: ['pending', 'verified', 'rejected'].map((value) => ({ value, label: t(`adminCredentials.status.${value}`) })) },
            { key: 'credential_type', label: t('adminCredentials.all_types'), options: ['license', 'degree', 'specialization', 'cle'].map((value) => ({ value, label: t(`adminCredentials.types.${value}`) })) },
            { key: 'storage_mode', label: t('adminCredentials.all_modes'), options: ['upload', 'link'].map((value) => ({ value, label: t(`adminCredentials.modes.${value}`) })) },
          ]}
          filterValues={{
            status: filters.status,
            credential_type: filters.credential_type,
            storage_mode: filters.storage_mode,
          }}
          onFilterChange={(k, v) => setFilters({ ...filters, [k]: v, page: 1 })}
          rowActions={(c) => (
            <Button size="sm" variant="ghost" title={t('adminCredentials.review_help')} onClick={() => setSelected(c)}>
              {t('common.review')}
            </Button>
          )}
        />
      </Card>

      <CredentialReviewModal credential={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
