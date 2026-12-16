import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { ArrowLeft, Pencil, ShieldCheck, UserRound, Trash2, Plus, X, Clock3 } from 'lucide-react';
import {
  useUser, useUserPermissions, useChangeUserStatus, useDeleteUser,
} from '../../../../hooks/queries/useUsersQuery';
import { useAssignRole, useRevokeRole, useRoles, useUserRoles } from '../../../../hooks/queries/useRolesQuery';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { Button } from '../../../../shared/components/ui/Button';
import { Card } from '../../../../shared/components/ui/Card';
import { StatusChip } from '../../../../shared/components/ui/StatusChip';
import { ConfirmDialog } from '../../../../shared/components/ui/ConfirmDialog';
import { EditUserDialog } from './EditUserDialog';
import { ROLE_COLOR } from '../../../../lib/constants';

const getId = (item) => String(item?.id || item?._id || '');

export default function AdminUserDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: user, isLoading, isError, error } = useUser(id);
  const { data: perms } = useUserPermissions(id);
  const { data: assignedRoles = [] } = useUserRoles(id);
  const { data: allRoles = [] } = useRoles();
  const changeStatus = useChangeUserStatus();
  const deleteUser = useDeleteUser();
  const assignRole = useAssignRole();
  const revokeRole = useRevokeRole();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [roleToAdd, setRoleToAdd] = useState('');

  const isProtected = Boolean(user?.is_system_admin || user?.system_admin_key === 'primary');
  const assignedIds = useMemo(() => new Set(assignedRoles.map(getId)), [assignedRoles]);
  const availableRoles = allRoles.filter((role) => !assignedIds.has(getId(role)));

  if (isLoading) return <Skeleton className="h-60" />;
  if (isError) return <Card className="p-6"><p role="alert" className="text-sm text-rose-700">Could not load this user: {error?.response?.data?.error?.message || error?.message}</p><Button className="mt-4" variant="secondary" onClick={() => navigate('/app/admin/users')}>Back to users</Button></Card>;
  if (!user) return <div className="text-ink-500">{t('adminUsers.not_found')}</div>;

  const toggleStatus = async () => {
    const next = user.status === 'active' ? 'suspended' : 'active';
    try {
      await changeStatus.mutateAsync({ id, body: { status: next, reason: 'Admin action from user management' } });
      toast.success(t(next === 'active' ? 'adminUsers.user_activated' : 'adminUsers.user_suspended'));
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || e?.message || t('adminUsers.update_failed'));
    }
  };

  const handleAssignRole = async (event) => {
    event.preventDefault();
    if (!roleToAdd) return;
    try {
      await assignRole.mutateAsync({ user_id: id, role_id: roleToAdd });
      toast.success('Role assigned.');
      setRoleToAdd('');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Could not assign role.');
    }
  };

  const handleRevokeRole = async (role) => {
    try {
      await revokeRole.mutateAsync({ user_id: id, role_id: getId(role) });
      toast.success('Role removed.');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Could not remove role.');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteUser.mutateAsync(id);
      toast.success('User account deactivated.');
      navigate('/app/admin/users');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || e?.message || 'Could not deactivate user.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate('/app/admin/users')}><ArrowLeft size={15} className="mr-2" />Back to users</Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil size={14} className="mr-2" />Edit details</Button>
          <Button variant={user.status === 'active' ? 'danger' : 'primary'} onClick={toggleStatus} disabled={changeStatus.isPending || isProtected} title={isProtected ? 'The primary system administrator must stay active.' : undefined}>
            {user.status === 'active' ? t('adminUsers.suspend') : t('adminUsers.activate')}
          </Button>
          <Button variant="danger" onClick={() => setDeleteOpen(true)} disabled={isProtected} title={isProtected ? 'The primary system administrator cannot be deleted.' : undefined}><Trash2 size={14} className="mr-2" />Deactivate account</Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-ink-100 bg-gradient-to-r from-brand-50 to-white p-5 md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-sm"><UserRound size={26} /></div>
              <div>
                <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold text-navy-900">{user.full_name || user.display_name || 'Unnamed user'}</h1>{isProtected && <span className="chip chip-progress"><ShieldCheck size={13} className="mr-1" />Primary system admin</span>}</div>
                <p className="mt-1 text-sm text-ink-600">{user.email}</p>
                <p className="text-sm text-ink-500">{user.phone || 'No phone number'}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className={ROLE_COLOR[user.user_type] || 'chip-archived'}>{t(`adminUsers.user_types.${user.user_type}`, { defaultValue: user.user_type })}</span>
                  <StatusChip status={user.status} />
                  <StatusChip status={user.kyc_status || 'none'} />
                </div>
              </div>
            </div>
            <p className="max-w-sm rounded-lg border border-brand-100 bg-white/80 p-3 text-xs leading-5 text-ink-600">Account status changes and deactivation are recorded in the audit trail. Deactivation preserves historical records.</p>
          </div>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <div><p className="text-xs font-medium uppercase tracking-wide text-ink-500">User ID</p><p className="mt-1 break-all font-mono text-xs text-navy-900">{user._id || user.id || id}</p></div>
          <div><p className="text-xs font-medium uppercase tracking-wide text-ink-500">Created</p><p className="mt-1 text-sm text-navy-900">{user.created_at ? new Date(user.created_at).toLocaleString() : '—'}</p></div>
          <div><p className="text-xs font-medium uppercase tracking-wide text-ink-500">Last sign-in</p><p className="mt-1 text-sm text-navy-900">{user.last_login_at ? new Date(user.last_login_at).toLocaleString() : 'Never signed in'}</p></div>
          <div><p className="text-xs font-medium uppercase tracking-wide text-ink-500">Account security</p><p className="mt-1 text-sm text-navy-900">{user.mfa_enabled ? 'MFA enabled' : 'MFA not enabled'} · {user.email_verified ? 'Email verified' : 'Email unverified'}</p></div>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-4">
            <div><h2 className="font-semibold text-navy-900">Access roles</h2><p className="mt-1 text-xs text-ink-500">Roles determine this user’s effective permissions.</p></div>
            <form onSubmit={handleAssignRole} className="flex gap-2">
              <select aria-label="Select role to assign" className="input min-w-36 text-sm" value={roleToAdd} onChange={(e) => setRoleToAdd(e.target.value)}><option value="">Add a role…</option>{availableRoles.map((role) => <option key={getId(role)} value={getId(role)}>{role.name} ({role.slug})</option>)}</select>
              <Button type="submit" size="sm" disabled={!roleToAdd || assignRole.isPending}><Plus size={14} className="mr-1" />Assign</Button>
            </form>
          </div>
          <div className="space-y-2 p-4">
            {assignedRoles.length ? assignedRoles.map((role) => <div key={getId(role)} className="flex items-center justify-between gap-3 rounded-lg border border-ink-100 p-3"><div><p className="text-sm font-medium text-navy-900">{role.name}</p><p className="text-xs text-ink-500">{role.slug}{role.is_system ? ' · system role' : ''}</p></div><Button size="sm" variant="ghost" title="Remove role" disabled={revokeRole.isPending || (isProtected && role.slug === 'admin')} onClick={() => handleRevokeRole(role)}><X size={15} /> <span className="sr-only">Remove {role.name}</span></Button></div>) : <p className="rounded-lg bg-ink-50 p-4 text-sm text-ink-500">No roles assigned.</p>}
            {isProtected && <p className="text-xs text-amber-700">The admin role is protected for the primary system administrator.</p>}
          </div>
        </Card>

        <Card>
          <div className="border-b border-ink-100 p-4"><h2 className="font-semibold text-navy-900">Effective permissions</h2><p className="mt-1 text-xs text-ink-500">Calculated from the assigned roles and role hierarchy.</p></div>
          <div className="max-h-80 overflow-y-auto p-4">
            {Array.isArray(perms?.permissions) && perms.permissions.length ? <div className="flex flex-wrap gap-2">{perms.permissions.map((permission) => <span key={permission} className="chip chip-progress">{permission}</span>)}</div> : <p className="text-sm text-ink-500">{t('adminUsers.no_permissions')}</p>}
          </div>
          {perms?.roles?.length > 0 && <div className="border-t border-ink-100 p-4 text-xs text-ink-500">Inherited from: {perms.roles.map((role) => role.name).join(', ')}</div>}
        </Card>
      </div>

      <Card className="flex items-start gap-3 p-4"><Clock3 size={17} className="mt-0.5 text-ink-500" /><div><h2 className="text-sm font-semibold text-navy-900">User audit history</h2><p className="mt-1 text-xs text-ink-500">Review this account’s changes, role assignments, and sign-in activity in <Link className="font-medium text-brand-700 hover:underline" to="/app/admin/audit-logs">Audit &amp; Investigation Logs</Link>.</p></div></Card>

      <EditUserDialog open={editOpen} onClose={() => setEditOpen(false)} user={user} />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Deactivate user account?"
        description={`This will deactivate ${user.full_name || user.email} and remove the account from active user lists. Historical records remain available for audit.`}
        confirmLabel="Deactivate account"
        danger
        loading={deleteUser.isPending}
      />
    </div>
  );
}
