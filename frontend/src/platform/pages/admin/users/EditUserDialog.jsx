import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Dialog } from '../../../../shared/components/ui/Dialog';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { useUpdateUser } from '../../../../hooks/queries/useUsersQuery';

const makeForm = (user) => ({
  full_name: user?.full_name || '',
  display_name: user?.display_name || '',
  preferred_language: user?.preferred_language || 'en',
  kyc_status: user?.kyc_status || 'none',
  kyc_tier: Number(user?.kyc_tier || 0),
});

export function EditUserDialog({ open, onClose, user }) {
  const update = useUpdateUser();
  const [form, setForm] = useState(() => makeForm(user));

  useEffect(() => {
    if (open) setForm(makeForm(user));
  }, [open, user]);

  const submit = async (event) => {
    event.preventDefault();
    try {
      await update.mutateAsync({ id: user._id || user.id, body: form });
      toast.success('User details updated.');
      onClose();
    } catch (error) {
      toast.error(error?.response?.data?.error?.message || error?.message || 'Could not update user.');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Edit user details" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="label">Full name<Input required minLength={2} maxLength={120} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></label>
          <label className="label">Display name<Input maxLength={120} value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></label>
          <label className="label">Preferred language<select className="input" value={form.preferred_language} onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}><option value="en">English</option><option value="am">Amharic</option></select></label>
          <label className="label">KYC status<select className="input" value={form.kyc_status} onChange={(e) => setForm({ ...form, kyc_status: e.target.value })}><option value="none">Not started</option><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select></label>
          <label className="label">KYC tier<Input type="number" min="0" max="3" step="1" value={form.kyc_tier} onChange={(e) => setForm({ ...form, kyc_tier: Number(e.target.value) })} /></label>
        </div>
        <p className="text-xs text-ink-500">Email, phone, account type, and password are managed through verified account and authentication workflows.</p>
        <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={update.isPending}>Cancel</Button>
          <Button type="submit" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save changes'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
