import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Shield, ShieldCheck, Search, RefreshCw, Pencil, KeyRound } from 'lucide-react';
import { useRoles } from '../../../../hooks/queries/useRolesQuery';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { Button } from '../../../../shared/components/ui/Button';
import { EmptyState } from '../../../../shared/components/ui/EmptyState';
import { Card } from '../../../../shared/components/ui/Card';
import { Input } from '../../../../shared/components/ui/Input';

export default function AdminRolesPage() {
  const { t } = useTranslation();
  const { data: roles = [], isLoading, isFetching, isError, error, refetch } = useRoles();
  const [query, setQuery] = useState('');
  const filteredRoles = useMemo(() => roles.filter((role) =>
    !query || `${role.name} ${role.slug} ${role.description || ''}`.toLowerCase().includes(query.toLowerCase())
  ), [roles, query]);
  const systemCount = roles.filter((role) => role.is_system).length;
  const permissionCount = roles.reduce((count, role) => count + (Array.isArray(role.permissions) ? role.permissions.length : 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('adminAccess.roles_title')}</h1>
          <p className="text-sm text-ink-500">Create roles, control permissions, and review protected system access.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => refetch()} disabled={isFetching}><RefreshCw size={14} className={`mr-2 ${isFetching ? 'animate-spin' : ''}`} />Refresh</Button>
          <Link to="/app/admin/roles/new" title={t('adminAccess.create_role_help')} className="btn-primary btn-md"><Plus size={16} />{t('adminAccess.new_role')}</Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center gap-3 p-4"><div className="rounded-lg bg-brand-50 p-2 text-brand-700"><Shield size={18} /></div><div><p className="text-xs text-ink-500">Defined roles</p><p className="text-xl font-semibold text-navy-900">{isLoading ? '…' : roles.length}</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><div className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><ShieldCheck size={18} /></div><div><p className="text-xs text-ink-500">System protected</p><p className="text-xl font-semibold text-navy-900">{isLoading ? '…' : systemCount}</p></div></Card>
        <Card className="flex items-center gap-3 p-4"><div className="rounded-lg bg-sky-50 p-2 text-sky-700"><KeyRound size={18} /></div><div><p className="text-xs text-ink-500">Permission grants across roles</p><p className="text-xl font-semibold text-navy-900">{isLoading ? '…' : permissionCount}</p></div></Card>
      </div>

      <Card className="p-4">
        <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search roles by name, slug, or description" className="pl-9" aria-label="Search roles" /></div>
      </Card>

      {isError && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Could not load roles: {error?.response?.data?.error?.message || error?.message || 'Unknown error'}</div>}
      {isLoading ? <Skeleton className="h-40" /> : filteredRoles.length === 0 ? (
        <EmptyState title={query ? 'No roles match your search' : t('adminAccess.no_roles')} description={query ? 'Try another role name or slug.' : 'Create a role to define a reusable set of permissions.'} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredRoles.map((role) => (
            <Card key={role._id} className="flex flex-col p-5 transition-shadow hover:shadow-popover">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800"><Shield size={18} /></div>
                  <div className="min-w-0"><h2 className="truncate font-semibold text-navy-900">{role.name}</h2><p className="truncate font-mono text-xs text-ink-500">{role.slug}</p></div>
                </div>
                {role.is_system && <span className="chip chip-progress shrink-0"><ShieldCheck size={12} className="mr-1" />System</span>}
              </div>
              <p className="mt-4 min-h-10 text-sm text-ink-600 line-clamp-2">{role.description || 'No description provided.'}</p>
              <div className="mt-4 flex items-center justify-between border-t border-ink-100 pt-3">
                <span className="text-xs text-ink-500">{t('adminAccess.permission_count', { count: Array.isArray(role.permissions) ? role.permissions.length : 0 })}</span>
                <Link to={`/app/admin/roles/${role._id}`} className="btn-secondary btn-sm"><Pencil size={13} />Manage</Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
