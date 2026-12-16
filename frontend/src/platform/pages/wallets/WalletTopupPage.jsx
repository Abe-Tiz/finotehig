import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CreditCard, Landmark, Smartphone, Wallet, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useMyWallet, useTopupWallet } from '../../../hooks/queries/useWalletsQuery';
import { usePaymentToggle } from '../../../hooks/queries/useSettingsQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

const PRESETS_ETB = [500, 1000, 2500, 5000];

export default function WalletTopupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const wallet = useMyWallet();
  const topup = useTopupWallet();
  const { data: toggleData } = usePaymentToggle();

  const [amountEtb, setAmountEtb] = useState('1000');
  const [method, setMethod] = useState('mobile_money');
  const [result, setResult] = useState(null);

  const w = wallet.data || {};
  const isWalletPaused = toggleData?.wallet_enabled === false || w.wallet_enabled === false;
  const isPilotMode = toggleData?.pilot_mode === true || toggleData?.global === false || w.payments_enabled === false;
  const isDisabled = isPilotMode || isWalletPaused;
  const isFrozen = w.status === 'frozen';
  const amountMinor = Math.round((Number(amountEtb) || 0) * 100);
  const currentBalance = w.available_minor ?? w.balance_minor ?? 0;
  const limitMinor = w.single_tx_limit_minor ?? 500_000;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (isDisabled) {
      toast.error(isWalletPaused ? t('wallet.topup_disabled') : t('wallet.topup_disabled_pilot'));
      return;
    }
    if (amountMinor < 100) {
      toast.error('Minimum top-up is 1.00 ETB (100 minor units).');
      return;
    }
    if (amountMinor > limitMinor) {
      toast.error(`Top-up exceeds your KYC tier limit (${(limitMinor / 100).toLocaleString()} ETB).`);
      return;
    }
    try {
      const data = await topup.mutateAsync({ amount_minor: amountMinor, method });
      const checkoutUrl =
        data?.intent?.checkout_url ||
        data?.intent?.payment_url ||
        data?.intent?.redirect_url;
      if (checkoutUrl && typeof window !== 'undefined') {
        window.location.href = checkoutUrl;
        return;
      }
      setResult(data);
        toast.success(t('wallet.topup_initiated'));
    } catch (err) {
      toast.error(
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to initiate top-up'
      );
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div className="flex items-center gap-3">
        <Button type="button" variant="ghost" onClick={() => navigate(-1)} className="!p-2">
          <ArrowLeft size={18} />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('wallet.topup_title')}</h1>
          <p className="text-sm text-ink-500">{t('wallet.topup_subtitle')}</p>
        </div>
      </div>

      {isDisabled && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 text-sm">
          <ShieldAlert size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">{isWalletPaused ? t('wallet.wallet_paused') : t('wallet.topup_disabled_pilot')}</div>
            <p className="text-xs text-amber-800 mt-0.5">
              {isWalletPaused ? t('wallet.existing_obligations') : t('pilot.banner_platform')}
            </p>
          </div>
        </div>
      )}

      {isFrozen && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm">
          <span className="font-bold">Wallet Frozen:</span> {w.frozen_reason || 'Top-ups are temporarily suspended.'}
        </div>
      )}

      {result ? (
        <div className="card card-body space-y-4 text-center py-8">
          <CheckCircle2 size={44} className="mx-auto text-emerald-600" />
          <h2 className="text-lg font-bold text-navy-900">{t('wallet.topup_created')}</h2>
          <p className="text-sm text-ink-500">
            {t('wallet.reference')} <span className="font-mono font-semibold text-navy-900">{result.reference || 'Pending'}</span>
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button onClick={() => navigate('/app/wallet')}>{t('wallet.back_wallet')}</Button>
            <Button variant="ghost" onClick={() => setResult(null)}>{t('wallet.new_topup')}</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="card card-body space-y-5">
          <div className="rounded-xl bg-brand-50 border border-brand-100 p-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-brand-800 text-sm font-medium">
              <Wallet size={18} /> {t('wallet.current_balance')}
            </div>
            <div className="text-xl font-bold text-navy-900">
              <AmountDisplay amountMinor={currentBalance} />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-ink-500 bg-ink-50 px-3 py-2 rounded-lg">
            <span>{t('wallet.single_limit', { tier: w.kyc_tier || 'basic' })}</span>
            <span className="font-semibold text-navy-900">
              <AmountDisplay amountMinor={limitMinor} />
              {w.kyc_status !== 'approved' && (
                <Link to="/app/kyc" className="ml-2 text-brand-700 hover:underline">Upgrade KYC</Link>
              )}
            </span>
          </div>

          <div>
            <label className="label">{t('wallet.quick_select')}</label>
            <div className="grid grid-cols-4 gap-2 mb-3">
              {PRESETS_ETB.map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={isDisabled || isFrozen}
                  onClick={() => setAmountEtb(String(v))}
                  className={`py-2 px-3 rounded-lg border text-sm font-semibold transition-colors disabled:opacity-50 ${
                    Number(amountEtb) === v
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50'
                  }`}
                >
                  {v.toLocaleString()}
                </button>
              ))}
            </div>
            <label className="label">{t('wallet.custom_amount')}</label>
            <Input
              type="number"
              min="1"
              step="0.01"
              value={amountEtb}
              onChange={(e) => setAmountEtb(e.target.value)}
              disabled={isDisabled || isFrozen}
              required
            />
          </div>

          <div>
            <label className="label">{t('wallet.payment_method')}</label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'mobile_money', label: t('wallet.mobile_money'), icon: Smartphone },
                { id: 'bank', label: t('wallet.bank_transfer'), icon: Landmark },
                { id: 'card', label: t('wallet.card'), icon: CreditCard },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={isDisabled || isFrozen}
                  onClick={() => setMethod(m.id)}
                  className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold flex flex-col items-center gap-1.5 transition-colors disabled:opacity-50 ${
                    method === m.id
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'
                  }`}
                >
                  <m.icon size={18} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={topup.isPending || amountMinor < 100 || isDisabled || isFrozen} tooltip={isDisabled ? (isWalletPaused ? t('wallet.topup_disabled') : t('wallet.topup_disabled_pilot')) : t('wallet.topup_subtitle')}>
              {topup.isPending ? t('wallet.topup_processing') : t('wallet.continue_amount', { amount: Number(amountEtb || 0).toLocaleString() })}
            </Button>
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
