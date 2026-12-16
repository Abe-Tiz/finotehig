import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { useCreateUser } from '../../../../hooks/queries/useUsersQuery';
import { useRoles } from '../../../../hooks/queries/useRolesQuery';
import { USER_TYPES } from '../../../../lib/constants';

export function CreateUserDialog({ open, onClose }) {
  const { t } = useTranslation();
  const create = useCreateUser();
  const { data: roles = [] } = useRoles();

  const [form, setForm] = useState({
    full_name: '', email: '', phone: '', password: '',
    user_type: 'customer', role_slugs: [],
  });

  const toggleRole = (slug) =>
    setForm((f) => ({
      ...f,
      role_slugs: f.role_slugs.includes(slug)
        ? f.role_slugs.filter((s) => s !== slug)
        : [...f.role_slugs, slug],
    }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      await create.mutateAsync(form);
      toast.success(t('adminUsers.created'));
      setForm({ full_name: '', email: '', phone: '', password: '', user_type: 'customer', role_slugs: [] });
      onClose?.();
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || err?.message || t('adminUsers.create_failed'));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('adminUsers.create_user')} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-500">Create an account, choose its account type, and grant only the roles it needs.</p>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="label">{t('adminUsers.full_name')}</label>
            <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          </div>
          <div>
            <label className="label">{t('adminUsers.email')}</label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div>
            <label className="label">{t('common.phone')}</label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </div>
          <div>
            <label className="label">{t('adminUsers.password')}</label>
            <Input type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
        </div>

        <div>
          <label className="label">{t('common.type')}</label>
          <select className="input" value={form.user_type} onChange={(e) => setForm({ ...form, user_type: e.target.value })}>
            {USER_TYPES.map((type) => <option key={type} value={type}>{t(`adminUsers.user_types.${type}`, { defaultValue: type })}</option>)}
          </select>
        </div>

        <div>
          <label className="label">{t('adminUsers.roles')}</label>
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <button
                key={r.slug}
                type="button"
                aria-pressed={form.role_slugs.includes(r.slug)}
                onClick={() => toggleRole(r.slug)}
                className={`chip ${form.role_slugs.includes(r.slug) ? 'chip-progress' : 'chip-archived'}`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? t('adminUsers.creating') : t('adminUsers.create_user')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
