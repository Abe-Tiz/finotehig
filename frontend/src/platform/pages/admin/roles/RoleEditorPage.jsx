import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckSquare, KeyRound, Save, ShieldCheck, Trash2 } from 'lucide-react';
import {
  useRole, useRoles, useCreateRole, useUpdateRole, useReplacePermissions, useDeleteRole,
} from '../../../../hooks/queries/useRolesQuery';
import { usePermissions } from '../../../../hooks/queries/usePermissionsQuery';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Textarea } from '../../../../shared/components/ui/Textarea';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { Card } from '../../../../shared/components/ui/Card';
import { ConfirmDialog } from '../../../../shared/components/ui/ConfirmDialog';

const errorMessage = (error, fallback) => error?.response?.data?.error?.message || error?.message || fallback;

export default function RoleEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';
  const { data: role, isLoading, isError, error } = useRole(!isNew ? id : null);
  const { data: allRoles = [] } = useRoles();
  const { data: allPerms = [], isError: permsError } = usePermissions();
  const create = useCreateRole();
  const update = useUpdateRole();
  const replace = useReplacePermissions();
  const deleteRole = useDeleteRole();
  const [form, setForm] = useState({ name: '', slug: '', description: '', parent_role_id: '', permissions: [] });
  const [permissionSearch, setPermissionSearch] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (isNew) {
      setForm({ name: '', slug: '', description: '', parent_role_id: '', permissions: [] });
    } else if (role) {
      setForm({
        name: role.name || '',
        slug: role.slug || '',
        description: role.description || '',
        parent_role_id: role.parent_role_id || '',
        permissions: role.permissions || [],
      });
    }
  }, [role, isNew]);

  const groupedPermissions = useMemo(() => {
    const filtered = allPerms.filter((permission) =>
      !permissionSearch || `${permission.code} ${permission.description || ''} ${permission.module || ''}`.toLowerCase().includes(permissionSearch.toLowerCase())
    );
    return filtered.reduce((groups, permission) => {
      const module = permission.module || 'other';
      (groups[module] ||= []).push(permission);
      return groups;
    }, {});
  }, [allPerms, permissionSearch]);

  const togglePermission = (code) => setForm((current) => ({
    ...current,
    permissions: current.permissions.includes(code)
      ? current.permissions.filter((permission) => permission !== code)
      : [...current.permissions, code],
  }));

  const toggleModule = (permissions, checked) => setForm((current) => {
    const codes = permissions.map((permission) => permission.code);
    const selected = new Set(current.permissions);
    codes.forEach((code) => checked ? selected.add(code) : selected.delete(code));
    return { ...current, permissions: [...selected] };
  });

  const submit = async (event) => {
    event.preventDefault();
    try {
      if (isNew) {
        const response = await create.mutateAsync({
          name: form.name.trim(),
          slug: form.slug.trim().toLowerCase(),
          description: form.description.trim() || null,
          parent_role_id: form.parent_role_id || null,
          permissions: form.permissions,
        });
        toast.success('Role created.');
        const newId = response?.data?.data?._id;
        navigate(newId ? `/app/admin/roles/${newId}` : '/app/admin/roles');
        return;
      }

      await update.mutateAsync({ id, body: {
        name: form.name.trim(),
        description: form.description.trim() || null,
        parent_role_id: form.parent_role_id || null,
      } });
      if (role?.slug !== 'admin' || !role?.is_system) {
        await replace.mutateAsync({ id, body: { permission_codes: form.permissions } });
      }
      toast.success('Role changes saved.');
    } catch (saveError) {
      toast.error(errorMessage(saveError, 'Could not save role changes.'));
    }
  };

  const handleDelete = async () => {
    try {
      await deleteRole.mutateAsync(id);
      toast.success('Role deleted.');
      navigate('/app/admin/roles');
    } catch (deleteError) {
      toast.error(errorMessage(deleteError, 'Could not delete role.'));
    }
  };

  if (!isNew && isLoading) return <Skeleton className="h-60" />;
  if (!isNew && isError) return <Card className="p-6"><p role="alert" className="text-sm text-rose-700">Could not load role: {errorMessage(error, 'Unknown error')}</p><Link to="/app/admin/roles"><Button className="mt-4" variant="secondary">Back to roles</Button></Link></Card>;
  if (!isNew && !role) return <Card className="p-6"><p className="text-sm text-ink-600">Role not found.</p><Link to="/app/admin/roles"><Button className="mt-4" variant="secondary">Back to roles</Button></Link></Card>;

  const protectedAdmin = Boolean(role?.is_system && role?.slug === 'admin');
  const saving = create.isPending || update.isPending || replace.isPending;
  const selectedCount = form.permissions.length;

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/app/admin/roles" className="mb-2 inline-flex items-center text-sm text-ink-500 hover:text-brand-700"><ArrowLeft size={14} className="mr-1" />Back to roles</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold text-navy-900">{isNew ? 'Create role' : `Manage ${role.name}`}</h1>{role?.is_system && <span className="chip chip-progress"><ShieldCheck size={12} className="mr-1" />System role</span>}</div>
          <p className="text-sm text-ink-500">Set role identity, inheritance, and access permissions.</p>
        </div>
        <div className="flex gap-2">
          {!isNew && !role.is_system && <Button type="button" variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 size={14} className="mr-2" />Delete role</Button>}
          <Button type="submit" disabled={saving || (!isNew && !role)}><Save size={14} className="mr-2" />{saving ? 'Saving…' : isNew ? 'Create role' : 'Save changes'}</Button>
        </div>
      </div>

      {protectedAdmin && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">The built-in admin role is protected. Its slug and permissions cannot be changed.</div>}

      <Card className="space-y-4 p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="label">Role name<Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength={2} maxLength={60} /></label>
          <label className="label">Slug<Input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} disabled={!isNew} required minLength={1} maxLength={60} pattern="[a-z0-9_-]+" title="Use lowercase letters, numbers, underscores, or hyphens." /><span className="mt-1 block text-xs font-normal text-ink-500">Stable identifier used by access control.</span></label>
          <label className="label md:col-span-2">Description<Textarea rows={3} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe what this role is for and who should receive it." /><span className="mt-1 block text-right text-xs font-normal text-ink-500">{form.description.length}/500</span></label>
          <label className="label md:col-span-2">Parent role<select className="input" value={form.parent_role_id} onChange={(event) => setForm({ ...form, parent_role_id: event.target.value })}><option value="">No parent role</option>{allRoles.filter((candidate) => candidate._id !== id).map((candidate) => <option key={candidate._id} value={candidate._id}>{candidate.name} ({candidate.slug})</option>)}</select><span className="mt-1 block text-xs font-normal text-ink-500">Permissions from a parent role are inherited.</span></label>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 p-5">
          <div><h2 className="flex items-center gap-2 font-semibold text-navy-900"><KeyRound size={16} />Permissions</h2><p className="mt-1 text-xs text-ink-500">Choose only the access this role needs. Selected: {selectedCount}{protectedAdmin ? ' · locked for the built-in admin role' : ''}</p></div>
          <div className="flex items-center gap-2"><CheckSquare size={14} className="text-ink-500" /><Input value={permissionSearch} onChange={(event) => setPermissionSearch(event.target.value)} placeholder="Filter permissions" aria-label="Filter permissions" className="w-56" /></div>
        </div>
        {permsError && <div role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Could not load permissions. Check your permission access and refresh.</div>}
        <div className="max-h-[620px] space-y-3 overflow-y-auto p-4">
          {Object.entries(groupedPermissions).map(([module, permissions]) => {
            const selectedInModule = permissions.filter((permission) => form.permissions.includes(permission.code)).length;
            return <section key={module} className="rounded-lg border border-ink-100">
              <div className="flex items-center justify-between gap-3 border-b border-ink-100 bg-ink-50/70 px-4 py-3"><div><h3 className="text-sm font-semibold capitalize text-navy-900">{module}</h3><p className="text-xs text-ink-500">{selectedInModule} of {permissions.length} selected</p></div><label className="flex items-center gap-2 text-xs font-medium text-ink-600"><input type="checkbox" checked={selectedInModule === permissions.length && permissions.length > 0} disabled={protectedAdmin} onChange={(event) => toggleModule(permissions, event.target.checked)} />Select module</label></div>
              <div className="grid gap-2 p-3 md:grid-cols-2">
                {permissions.map((permission) => <label key={permission.code} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${form.permissions.includes(permission.code) ? 'border-brand-200 bg-brand-50/50' : 'border-ink-100 hover:bg-ink-50'} ${protectedAdmin ? 'cursor-not-allowed opacity-70' : ''}`}><input type="checkbox" className="mt-1" checked={form.permissions.includes(permission.code)} disabled={protectedAdmin} onChange={() => togglePermission(permission.code)} /><span className="min-w-0"><span className="block break-all font-mono text-xs font-semibold text-navy-900">{permission.code}</span>{permission.description && <span className="mt-1 block text-xs text-ink-500">{permission.description}</span>}</span></label>)}
              </div>
            </section>;
          })}
          {!Object.keys(groupedPermissions).length && <p className="p-8 text-center text-sm text-ink-500">No permissions match that filter.</p>}
        </div>
      </Card>

      <ConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={handleDelete} title="Delete role?" description={`Delete the “${role?.name}” role? This removes the role from active role lists. Existing user assignments should be reviewed first.`} confirmLabel="Delete role" danger loading={deleteRole.isPending} />
    </form>
  );
}
