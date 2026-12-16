import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Users, Plus, RefreshCw, ShieldCheck, Eye } from 'lucide-react';
import { useUsers } from '../../../../hooks/queries/useUsersQuery';
import { Card } from '../../../../shared/components/ui/Card';
import { Button } from '../../../../shared/components/ui/Button';
import { DataTable } from '../../../../shared/components/ui/DataTable';
import { StatusChip } from '../../../../shared/components/ui/StatusChip';
import { CreateUserDialog } from './CreateUserDialog';

export default function AdminUsersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    page: 1,
    page_size: 20,
    user_type: '',
    status: '',
    q: '',
  });
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isFetching, isError, error, refetch } = useUsers(filters);
  const items = data?.items ?? [];
  const meta = data?.meta?.pagination ?? {};

  const columns = [
    {
      key: 'full_name',
      label: t('adminUsers.name'),
      render: (u) => (
        <div>
          <div className="flex flex-wrap items-center gap-1 font-medium text-navy-900">{u.full_name || '—'}{(u.is_system_admin || u.system_admin_key === 'primary') && <span className="chip chip-progress"><ShieldCheck size={12} className="mr-1" />Protected</span>}</div>
          <div className="text-xs text-ink-500">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'user_type',
      label: t('common.type'),
      render: (u) => (
        <span className="chip chip-archived capitalize">{t(`adminUsers.user_types.${u.user_type}`, { defaultValue: u.user_type })}</span>
      ),
    },
    {
      key: 'roles',
      label: 'Access roles',
      render: (u) => <div className="flex max-w-56 flex-wrap gap-1">{(u.roles || []).slice(0, 2).map((role) => <span key={role} className="chip chip-archived">{role}</span>)}{(u.roles || []).length > 2 && <span className="text-xs text-ink-500">+{u.roles.length - 2}</span>}{!u.roles?.length && <span className="text-xs text-ink-500">No roles</span>}</div>,
    },
    {
      key: 'phone',
      label: t('common.phone'),
      render: (u) => u.phone || '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (u) => <StatusChip status={u.status} />,
    },
    {
      key: 'kyc_status',
      label: t('adminUsers.kyc'),
      render: (u) => <StatusChip status={u.kyc_status || 'none'} />,
    },
    {
      key: 'created_at',
      label: t('common.created'),
      render: (u) => u.created_at ? new Date(u.created_at).toLocaleDateString() : '—',
    },
    {
      key: 'last_login_at',
      label: 'Last sign-in',
      render: (u) => u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <Users size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">{t('adminUsers.title')}</h1>
            <p className="text-sm text-ink-500">Search, review access, and manage platform accounts.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => refetch()} disabled={isFetching} title="Refresh user list">
            <RefreshCw size={14} className={`mr-2 ${isFetching ? 'animate-spin' : ''}`} />Refresh
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
          <Plus size={14} className="mr-1" /> {t('adminUsers.create_user')}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center gap-3 p-4"><div className="rounded-lg bg-brand-50 p-2 text-brand-700"><Users size={18} /></div><div><p className="text-xs text-ink-500">Accounts matching filters</p><p className="text-xl font-semibold text-navy-900">{meta.total ?? (isLoading ? '…' : items.length)}</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><div className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><ShieldCheck size={18} /></div><div><p className="text-xs text-ink-500">Protected system admin</p><p className="text-sm font-semibold text-navy-900">Cannot be disabled or deleted</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><div className="rounded-lg bg-sky-50 p-2 text-sky-700"><Eye size={18} /></div><div><p className="text-xs text-ink-500">Account management</p><p className="text-sm font-semibold text-navy-900">Open a user to edit details and roles</p></div></Card>
      </div>

      <Card>
        {isError && <div role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Could not load users: {error?.response?.data?.error?.message || error?.message || 'Unknown error'}</div>}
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
          searchPlaceholder={t('adminUsers.search_placeholder')}
          searchValue={filters.q}
          onSearchChange={(q) => setFilters({ ...filters, q, page: 1 })}
          filters={[
            {
              key: 'user_type',
              label: t('adminUsers.all_types'),
              options: ['lawyer', 'customer', 'admin', 'support'].map((value) => ({ value, label: t(`adminUsers.user_types.${value}`) })),
            },
            {
              key: 'status',
              label: t('common.all_statuses'),
              options: ['pending', 'active', 'suspended', 'deactivated'].map((value) => ({ value, label: t(`common.status_values.${value}`, { defaultValue: value }) })),
            },
          ]}
          filterValues={{ user_type: filters.user_type, status: filters.status }}
          onFilterChange={(k, v) => setFilters({ ...filters, [k]: v, page: 1 })}
          rowActions={(u) => <Button size="sm" variant="ghost" onClick={() => navigate(`/app/admin/users/${u.id || u._id}`)}><Eye size={14} className="mr-1" />Manage</Button>}
          onRowClick={(u) => navigate(`/app/admin/users/${u.id || u._id}`)}
        />
      </Card>

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
