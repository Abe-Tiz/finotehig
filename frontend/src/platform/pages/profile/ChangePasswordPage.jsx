import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Key, Eye, EyeOff, ShieldCheck, CheckCircle2, UserCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

import { useAuthStore } from '../../../store/authStore';
import { useChangePassword } from '../../../hooks/queries/useAuthQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export default function ChangePasswordPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const changePassword = useChangePassword();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savedAt, setSavedAt] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!oldPassword) {
      toast.error(t('auth.enter_current_password', 'Please enter your current password'));
      return;
    }
    if (newPassword.length < 8) {
      toast.error(t('auth.password_min_length', 'New password must be at least 8 characters'));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t('auth.passwords_mismatch', 'New password and confirmation do not match'));
      return;
    }
    try {
      await changePassword.mutateAsync({
        old_password: oldPassword,
        new_password: newPassword,
      });
      toast.success(t('auth.password_changed', 'Password changed successfully'));
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswords(false);
      setSavedAt(new Date());
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Password change failed');
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            {t('auth.change_password', 'Change Password')}
          </h1>
          <p className="text-sm text-ink-500 mt-1">
            Update the password for your currently signed-in account.
          </p>
        </div>
        <Link to="/app/settings/security" className="btn btn-ghost btn-sm inline-flex items-center gap-1.5">
          <ShieldCheck size={15} /> Security &amp; 2FA
        </Link>
      </div>

      {/* Signed-in user banner */}
      <div className="card card-body flex items-center justify-between gap-3 bg-ink-50/70">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-navy-900 text-white flex items-center justify-center text-sm font-bold shrink-0">
            {(user?.full_name || user?.email || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-navy-900 truncate">
              {user?.full_name || 'Signed-in User'}
            </div>
            <div className="text-xs text-ink-500 truncate">{user?.email || '—'}</div>
          </div>
        </div>
        <span className="chip chip-progress capitalize inline-flex items-center gap-1 shrink-0">
          <UserCheck size={12} /> {user?.user_type || 'user'}
        </span>
      </div>

      {savedAt && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>Password updated at {savedAt.toLocaleTimeString()}.</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="card card-body space-y-4">
        {/* Bind hidden read-only username so browsers associate the password update with the active user */}
        <input
          type="text"
          name="username"
          value={user?.email || ''}
          autoComplete="username"
          readOnly
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        />

        <div>
          <label className="label">{t('auth.current_password', 'Current password')}</label>
          <Input
            type={showPasswords ? 'text' : 'password'}
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <div>
          <label className="label">{t('auth.new_password', 'New password')}</label>
          <Input
            type={showPasswords ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
          <p className="text-xs text-ink-500 mt-1">
            {t('auth.password_hint', 'Minimum 8 characters')}
          </p>
        </div>

        <div>
          <label className="label">{t('auth.confirm_new_password', 'Confirm new password')}</label>
          <Input
            type={showPasswords ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-ink-600 hover:text-navy-900 select-none"
          >
            {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
            {showPasswords
              ? t('auth.hide_passwords', 'Hide passwords')
              : t('auth.show_passwords', 'Show passwords')}
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-ink-100">
          <Button type="submit" disabled={changePassword.isPending}>
            <Key size={15} className="mr-1.5" />
            {changePassword.isPending
              ? t('common.saving', 'Updating…')
              : t('auth.update_password', 'Update password')}
          </Button>
        </div>
      </form>
    </div>
  );
}
