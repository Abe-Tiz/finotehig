import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { SeoHead } from '../../components/SeoHead';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { useResetPassword } from '../../../hooks/queries/useAuthQuery';
import { handleApiError } from '../../../lib/error';

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const reset = useResetPassword();

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await reset.mutateAsync({ token, new_password: newPassword });
      toast.success(t('auth.password_updated'));
      navigate('/login', { replace: true });
    } catch (err) { handleApiError(err); }
  };

  return (
    <>
      <SeoHead title={t('auth.reset_title')} />
      <section className="min-h-[70vh] flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-bold text-navy-900 text-center">{t('auth.reset_title')}</h1>
          <form onSubmit={onSubmit} className="card card-body mt-6 space-y-4">
            <div>
              <label className="label">{t('auth.new_password')}</label>
              <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full" disabled={reset.isPending || !token}>
              {reset.isPending ? t('auth.updating') : t('auth.update_password')}
            </Button>
            <div className="text-center text-sm text-ink-500">
              <Link to="/login" className="text-brand-700 hover:underline">{t('auth.back_login')}</Link>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}