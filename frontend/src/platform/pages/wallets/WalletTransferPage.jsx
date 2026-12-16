import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Send, Wallet, ShieldAlert, CheckCircle2, Info } from 'lucide-react';
import { useMyWallet, useTransferWallet } from '../../../hooks/queries/useWalletsQuery';
import { usePaymentToggle } from '../../../hooks/queries/useSettingsQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export default function WalletTransferPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const wallet = useMyWallet();
  const transfer = useTransferWallet();
  const { data: toggleData } = usePaymentToggle();

  const [recipient, setRecipient] = useState('');
  const [amountEtb, setAmountEtb] = useState('');
  const [reason, setReason] = useState('');
  const [receipt, setReceipt] = useState(null);

  const w = wallet.data || {};
  const isWalletPaused = toggleData?.wallet_enabled === false || w.wallet_enabled === false;
  const isPilotMode = toggleData?.pilot_mode === true || toggleData?.global === false || w.payments_enabled === false;
  const isDisabled = isPilotMode || isWalletPaused;
  const availableMinor = w.available_minor ?? w.balance_minor ?? 0;
  const limitMinor = w.single_tx_limit_minor ?? 500_000;
  const amountMinor = Math.round((Number(amountEtb) || 0) * 100);
  const isFrozen = w.status === 'frozen';

  const onSubmit = async (e) => {
    e.preventDefault();
    if (isDisabled) {
      toast.error(isWalletPaused ? t('wallet.transfer_disabled') : t('wallet.topup_disabled_pilot'));
      return;
    }
    if (!recipient.trim()) {
      toast.error('Enter recipient user ID or email.');
      return;
    }
    if (amountMinor <= 0) {
      toast.error('Amount must be greater than 0.');
      return;
    }
    if (amountMinor > availableMinor) {
      toast.error('Insufficient available wallet balance.');
      return;
    }
    if (amountMinor > limitMinor) {
      toast.error(`Amount exceeds your KYC tier limit (${(limitMinor / 100).toLocaleString()} ETB).`);
      return;
    }
    if (reason.trim().length < 3) {
      toast.error('Please enter a reason (at least 3 characters).');
      return;
    }
    try {
      const res = await transfer.mutateAsync({
        to_user_id: recipient.trim(),
        amount_minor: amountMinor,
        reason: reason.trim(),
      });
      setReceipt({
        recipient: recipient.trim(),
        amount_minor: amountMinor,
        new_balance: res?.from_balance_minor,
        ref: res?.out_transaction?.transaction_ref,
      });
      toast.success(t('wallet.transfer_success'));
    } catch (err) {
      toast.error(
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Transfer failed'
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
          <h1 className="text-2xl font-bold text-navy-900">{t('wallet.transfer_title')}</h1>
          <p className="text-sm text-ink-500">{t('wallet.transfer_subtitle')}</p>
        </div>
      </div>

      {isDisabled && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 text-sm">
          <ShieldAlert size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">{isWalletPaused ? t('wallet.wallet_paused') : t('wallet.topup_disabled_pilot')}</div>
            <p className="text-xs text-amber-800 mt-0.5">
              {isWalletPaused ? t('wallet.transfer_disabled') : t('pilot.banner_platform')}
            </p>
          </div>
        </div>
      )}

      {isFrozen && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm">
          <span className="font-bold">Wallet Frozen:</span> {w.frozen_reason || 'Transfers are suspended.'}
        </div>
      )}

      {receipt ? (
        <div className="card card-body text-center py-8 space-y-4">
          <CheckCircle2 size={44} className="mx-auto text-emerald-600" />
          <h2 className="text-lg font-bold text-navy-900">{t('wallet.transfer_completed')}</h2>
          <p className="text-sm text-ink-600">
            Sent <strong><AmountDisplay amountMinor={receipt.amount_minor} /></strong> to{' '}
            <span className="font-mono text-navy-900">{receipt.recipient}</span>
          </p>
          {receipt.ref && (
            <p className="text-xs text-ink-500 font-mono">Ledger Ref: {receipt.ref}</p>
          )}
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/app/wallet" className="btn btn-primary">{t('wallet.back_wallet')}</Link>
            <Button variant="ghost" onClick={() => { setReceipt(null); setAmountEtb(''); setReason(''); }}>
              {t('wallet.transfer')}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="card card-body space-y-5">
          <div className="rounded-xl bg-brand-50 border border-brand-100 p-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-brand-800 text-sm font-medium">
              <Wallet size={18} /> {t('wallet.available_balance')}
            </div>
            <div className="text-xl font-bold text-navy-900">
              <AmountDisplay amountMinor={availableMinor} />
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-ink-500 bg-ink-50 px-3 py-2 rounded-lg">
            <Info size={14} className="text-brand-700 shrink-0" />
            <span>
              KYC tier limit: <strong className="text-navy-900"><AmountDisplay amountMinor={limitMinor} /></strong> per transfer.{' '}
              {w.kyc_status !== 'approved' && (
                <Link to="/app/kyc" className="text-brand-700 hover:underline">Upgrade via KYC</Link>
              )}
            </span>
          </div>

          <div>
            <label className="label">{t('wallet.recipient')}</label>
            <Input
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="e.g. client@example.com or 671f..."
              disabled={isDisabled || isFrozen}
              required
            />
          </div>

          <div>
            <label className="label">{t('wallet.amount')}</label>
            <Input
              type="number"
              min="1"
              step="0.01"
              value={amountEtb}
              onChange={(e) => setAmountEtb(e.target.value)}
              placeholder="e.g. 250.00"
              disabled={isDisabled || isFrozen}
              required
            />
          </div>

          <div>
            <label className="label">{t('wallet.transfer_note')}</label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Consultation retainer share"
              disabled={isDisabled || isFrozen}
              required
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={transfer.isPending || isDisabled || isFrozen || amountMinor <= 0} tooltip={isDisabled ? (isWalletPaused ? t('wallet.transfer_disabled') : t('wallet.topup_disabled_pilot')) : t('wallet.transfer_subtitle')}>
              <Send size={15} className="mr-1.5" />
              {transfer.isPending ? t('wallet.sending') : t('wallet.send_transfer')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => navigate('/app/wallet')}>
              {t('wallet.cancel')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
