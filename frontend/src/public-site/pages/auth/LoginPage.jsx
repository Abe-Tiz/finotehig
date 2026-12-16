import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, ArrowLeft, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';

import { SeoHead } from '../../components/SeoHead';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { useLogin } from '../../../hooks/queries/useAuthQuery';
import { handleApiError } from '../../../lib/error';
import { dashboardPathFor } from '../../../platform/routes/guards';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const next = params.get('next');
  const login = useLogin();

  const [form, setForm] = useState({ identifier: '', password: '', mfa_code: '' });
  const [mfaStep, setMfaStep] = useState(false);

  /* ── Show "session expired" message when we bounced the user here ── */
  useEffect(() => {
    const stored = sessionStorage.getItem('cfh-logout-reason');
    if (stored) {
      toast.error(stored);
      sessionStorage.removeItem('cfh-logout-reason');
    } else if (params.get('expired')) {
      toast.error(t('auth.session_expired'));
    }

    if (params.get('expired')) {
      const cleanNext = params.get('next');
      navigate(cleanNext ? `/login?next=${cleanNext}` : '/login', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      const session = await login.mutateAsync(form);
      toast.success(t('auth.welcome_back'));
      navigate(next || dashboardPathFor(session.user?.user_type), { replace: true });
    } catch (err) {
      if (err?.details?.mfa_required) {
        setMfaStep(true);
        toast(t('auth.mfa_prompt'), {
          icon: '🔐',
        });
        return;
      }
      handleApiError(err);
    }
  };

  const registerLink = next
    ? `/register?next=${encodeURIComponent(next)}`
    : '/register';

  return (
    <>
      <SeoHead title={t('auth.login_title')} />
      <section className="min-h-[70vh] flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-bold text-navy-900 text-center">
            {mfaStep ? t('auth.mfa_title') : t('auth.login_title')}
          </h1>
          <p className="text-center text-ink-500 text-sm mt-2">
            {mfaStep
              ? t('auth.mfa_subtitle')
              : t('auth.login_subtitle')}
          </p>

          <form onSubmit={onSubmit} className="card card-body mt-8 space-y-4">
            {!mfaStep ? (
              <>
                <div>
                  <label className="label">{t('auth.identifier')}</label>
                  <Input
                    value={form.identifier}
                    onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                    placeholder={t('auth.email_placeholder')}
                    required
                  />
                </div>
                <div>
                  <label className="label">{t('auth.password')}</label>
                  <Input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label flex items-center justify-between">
                    <span>{t('auth.mfa')}</span>
                    <span className="text-[11px] font-normal text-ink-500">{t('auth.mfa_if_enabled')}</span>
                  </label>
                  <Input
                    value={form.mfa_code}
                    onChange={(e) => setForm({ ...form, mfa_code: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                    placeholder={t('auth.mfa_placeholder')}
                    maxLength={6}
                  />
                </div>
              </>
            ) : (
              <div className="space-y-4 py-2">
                <div className="flex items-center justify-center">
                  <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center">
                    <ShieldCheck size={30} />
                  </div>
                </div>
                <div>
                  <label className="label text-center block">{t('auth.mfa_code_label')}</label>
                  <Input
                    autoFocus
                    value={form.mfa_code}
                    onChange={(e) => setForm({ ...form, mfa_code: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                    placeholder="000000"
                    className="text-center tracking-[0.5em] font-mono text-xl py-3"
                    maxLength={6}
                    required
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMfaStep(false);
                    setForm({ ...form, mfa_code: '' });
                  }}
                  className="text-xs text-ink-500 hover:text-navy-900 inline-flex items-center gap-1"
                >
                  <ArrowLeft size={12} /> Back to email & password
                </button>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={login.isPending}>
              {login.isPending ? (
                t('auth.login_loading')
              ) : mfaStep ? (
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound size={16} /> Verify & Sign In
                </span>
              ) : (
                t('auth.login_button')
              )}
            </Button>

            {!mfaStep && (
              <div className="flex items-center justify-between text-sm">
                <Link to="/forgot" className="text-brand-700 hover:underline">
                  {t('auth.forgot')}
                </Link>
                <Link to={registerLink} className="text-brand-700 hover:underline">
                  {t('auth.create_account')}
                </Link>
              </div>
            )}
          </form>
        </div>
      </section>
    </>
  );
}
