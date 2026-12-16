import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { SeoHead } from '../../components/SeoHead';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { useRegister } from '../../../hooks/queries/useAuthQuery';
import { handleApiError } from '../../../lib/error';
import { track } from '../../../lib/analytics';

export default function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [type, setType] = useState(params.get('type') === 'lawyer' ? 'lawyer' : 'customer');
  const register = useRegister();

  const [form, setForm] = useState({
    full_name: '', email: '', phone: '', password: '', preferred_language: 'en',
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await register.mutateAsync({ ...form, user_type: type });
      track('signup', { user_type: type });
      toast.success(t('auth.account_created'));
      navigate('/app/dashboard', { replace: true });
    } catch (err) { handleApiError(err); }
  };

  return (
    <>
      <SeoHead title={t('auth.register_title')} />
      <section className="min-h-[70vh] flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg">
          <h1 className="text-2xl font-bold text-navy-900 text-center">{t('auth.register_title')}</h1>
          <p className="text-center text-ink-500 text-sm mt-2">{t('auth.register_subtitle')}</p>

          <div className="mt-6 flex bg-ink-100 rounded-lg p-1">
            {['customer','lawyer'].map((r) => (
              <button key={r} type="button" onClick={() => setType(r)}
                className={`flex-1 py-2 text-sm rounded-md transition-colors ${
                  type === r ? 'bg-white text-navy-900 shadow-card font-medium' : 'text-ink-500 hover:text-navy-900'
                }`}>
                {r === 'customer' ? t('auth.iam_customer') : t('auth.iam_lawyer')}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="card card-body mt-6 space-y-4">
            <div>
              <label className="label">{t('auth.full_name')}</label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor="register-email">{t('auth.email')}</label>
                <Input id="register-email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div>
                <label className="label">{t('auth.phone')}</label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              </div>
            </div>
            <div>
              <label className="label">{t('auth.password')}</label>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
              <p className="helper-text">{t('auth.password_hint')}</p>
            </div>
            <div>
              <label className="label">{t('auth.preferred_language')}</label>
              <select className="input" value={form.preferred_language} onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}>
                <option value="en">{t('auth.language_english')}</option>
                <option value="am">{t('auth.language_amharic')}</option>
              </select>
            </div>
            <Button type="submit" className="w-full" disabled={register.isPending}>
              {register.isPending ? t('auth.register_loading') : t('auth.register_button')}
            </Button>
            <div className="text-center text-sm text-ink-500">
              {t('auth.have_account')} <Link to="/login" className="text-brand-700 hover:underline">{t('auth.login_button')}</Link>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
