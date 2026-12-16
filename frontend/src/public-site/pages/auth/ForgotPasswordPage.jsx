import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { SeoHead } from '../../components/SeoHead';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { useForgotPassword } from '../../../hooks/queries/useAuthQuery';
import { handleApiError } from '../../../lib/error';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [identifier, setIdentifier] = useState('');
  const forgot = useForgotPassword();

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await forgot.mutateAsync({ identifier });
      toast.success(t('auth.reset_sent'));
    } catch (err) { handleApiError(err); }
  };

  return (
    <>
      <SeoHead title={t('auth.forgot_title')} />
      <section className="min-h-[70vh] flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-bold text-navy-900 text-center">{t('auth.forgot_title')}</h1>
          <p className="text-center text-ink-500 text-sm mt-2">{t('auth.forgot_subtitle')}</p>
          <form onSubmit={onSubmit} className="card card-body mt-6 space-y-4">
            <div>
              <label className="label">{t('auth.identifier')}</label>
              <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full" disabled={forgot.isPending}>
              {forgot.isPending ? t('auth.sending') : t('auth.send_reset')}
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