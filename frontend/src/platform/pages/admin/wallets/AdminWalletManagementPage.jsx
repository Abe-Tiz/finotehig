import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Search, Wallet, Shield, Clock, TrendingUp, User, Banknote, RefreshCw,
  AlertTriangle, Lock, CreditCard, Scale, CheckCircle2, Eye,
} from 'lucide-react';
import {
  useAllWallets,
  useWalletByUser,
  useUserTransactions,
  useAdminAdjustWallet,
  useFreezeWallet,
  useUnfreezeWallet,
  useReconcileWallet,
  useReconcileAllWallets,
} from '../../../../hooks/queries/useWalletsQuery';
import { useAuthStore } from '../../../../store/authStore';
import { AmountDisplay } from '../../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { Badge } from '../../../../shared/components/ui/Badge';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import toast from 'react-hot-toast';

const ROLE_ADMIN = 'admin';

export default function AdminWalletManagementPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { userId } = useParams();
  const roles = useAuthStore((s) => s.roles);
  const isAdmin = roles.includes(ROLE_ADMIN);

  // Directory filters
  const [dirPage, setDirPage] = useState(1);
  const [dirSearch, setDirSearch] = useState('');
  const [dirRole, setDirRole] = useState('');
  const [dirStatus, setDirStatus] = useState('');

  // Inspected wallet state
  const [prevParam, setPrevParam] = useState(userId || '');
  const [searchUserId, setSearchUserId] = useState(userId || '');
  const [targetUserId, setTargetUserId] = useState(userId || '');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustType, setAdjustType] = useState('credit');
  const [showAdjustForm, setShowAdjustForm] = useState(false);
  const [reconcileResult, setReconcileResult] = useState(null);

  if ((userId || '') !== prevParam) {
    setPrevParam(userId || '');
    setSearchUserId(userId || '');
    setTargetUserId(userId || '');
    setShowAdjustForm(false);
    setReconcileResult(null);
  }

  const allWalletsQ = useAllWallets({
    page: dirPage,
    page_size: 15,
    ...(dirRole ? { user_type: dirRole } : {}),
    ...(dirStatus ? { status: dirStatus } : {}),
    ...(dirSearch.trim() ? { q: dirSearch.trim() } : {}),
  });

  const walletQuery = useWalletByUser(targetUserId);
  const txnsQuery = useUserTransactions(targetUserId, { limit: 50 });
  const adjust = useAdminAdjustWallet();
  const freeze = useFreezeWallet();
  const unfreeze = useUnfreezeWallet();
  const reconcileOne = useReconcileWallet();
  const reconcileAll = useReconcileAllWallets();

  const summary = allWalletsQ.data?.summary || {};
  const directoryItems = allWalletsQ.data?.items || [];
  const dirPages = allWalletsQ.data?.pages || 1;
  const dirTotal = allWalletsQ.data?.total || 0;

  const w = walletQuery.data || {};
  const walletLoading = walletQuery.isLoading;
  const resolvedUserId = w.user_id || targetUserId;
  const txns = Array.isArray(txnsQuery.data) ? txnsQuery.data : [];

  const availableMinor = w.available_minor ?? w.balance_minor ?? 0;
  const escrowLocked = w.escrow_locked_minor ?? 0;
  const pendingWithdrawal = w.pending_withdrawal_minor ?? 0;
  const lifetimeEarned = w.lifetime_earnings_minor ?? 0;
  const walletStatus = w.status || 'active';
  const walletStatusLabel = t(walletStatus === 'frozen' ? 'adminWallet.status_frozen' : 'adminWallet.status_active');

  const selectWallet = (uid) => {
    setReconcileResult(null);
    setShowAdjustForm(false);
    setSearchUserId(uid);
    setTargetUserId(uid);
    navigate(`/app/admin/wallets/${encodeURIComponent(uid)}`);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchUserId.trim()) {
      toast.error(t('adminWallet.search_required'));
      return;
    }
    selectWallet(searchUserId.trim());
  };

  const handleClear = () => {
    setSearchUserId('');
    setTargetUserId('');
    setShowAdjustForm(false);
    setReconcileResult(null);
    navigate('/app/admin/wallets');
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    if (!resolvedUserId) return toast.error(t('adminWallet.no_target'));
    const amount = Math.round((Number(adjustAmount) || 0) * 100);
    if (amount < 1) return toast.error(t('adminWallet.positive_amount'));
    if (adjustReason.trim().length < 3) return toast.error(t('adminWallet.reason_min'));
    try {
      await adjust.mutateAsync({
        user_id: resolvedUserId,
        amount_minor: adjustType === 'credit' ? amount : -amount,
        reason: adjustReason.trim(),
      });
      toast.success(t('adminWallet.adjust_success'));
      setAdjustAmount('');
      setAdjustReason('');
      setAdjustType('credit');
      setShowAdjustForm(false);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('adminWallet.adjust_failed'));
    }
  };

  const handleFreeze = async () => {
    if (!resolvedUserId) return;
    const reason = window.prompt(t('adminWallet.freeze_reason_prompt'), t('adminWallet.freeze_default_reason'));
    if (!reason || reason.trim().length < 3) return;
    try {
      await freeze.mutateAsync({ user_id: resolvedUserId, reason: reason.trim() });
      toast.success(t('adminWallet.wallet_frozen'));
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('adminWallet.freeze_failed'));
    }
  };

  const handleUnfreeze = async () => {
    if (!resolvedUserId) return;
    try {
      await unfreeze.mutateAsync({ user_id: resolvedUserId, reason: 'Admin unfreeze via management console' });
      toast.success(t('adminWallet.wallet_unfrozen'));
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('adminWallet.unfreeze_failed'));
    }
  };

  const handleReconcileOne = async () => {
    if (!w._id) return;
    try {
      const res = await reconcileOne.mutateAsync({ walletId: w._id, auto_correct: false });
      setReconcileResult(res);
      if (res.drift_minor === 0) {
        toast.success(t('adminWallet.reconciled_clean'));
      } else {
        toast.error(t('adminWallet.drift_detected', { amount: (res.drift_minor / 100).toFixed(2) }));
      }
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('adminWallet.reconcile_failed'));
    }
  };

  const handleReconcileAll = async () => {
    try {
      const res = await reconcileAll.mutateAsync({ auto_correct: false });
      toast.success(t('adminWallet.reconcile_summary', { scanned: res.scanned, drifted: res.drifted }));
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('adminWallet.platform_reconcile_failed'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('adminWallet.title')}</h1>
          <p className="text-sm text-ink-500">{t('adminWallet.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            onClick={handleReconcileAll}
            disabled={reconcileAll.isPending || !isAdmin}
          >
            <CheckCircle2 size={15} className="mr-1.5 text-emerald-600" />
            {reconcileAll.isPending ? t('adminWallet.reconciling') : t('adminWallet.reconcile_all')}
          </Button>
          {targetUserId && (
            <Button variant="ghost" onClick={handleClear}>
              {t('adminWallet.back_directory')}
            </Button>
          )}
        </div>
      </div>

      {/* Platform Wallet Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card card-body">
          <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.total_wallets')}</div>
          <div className="text-2xl font-bold text-navy-900 mt-1 tabular-nums">
            {summary.total_wallets ?? 0}
          </div>
          <div className="text-xs text-ink-500 mt-1">
            {t('adminWallet.active_frozen', { active: summary.active_wallets ?? 0, frozen: summary.frozen_wallets ?? 0 })}
          </div>
        </div>
        <div className="card card-body">
          <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.available_float')}</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            <AmountDisplay amountMinor={summary.total_available_minor || 0} />
          </div>
          <div className="text-xs text-ink-500 mt-1">{t('adminWallet.float_description')}</div>
        </div>
        <div className="card card-body">
          <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.escrow_held')}</div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
            <AmountDisplay amountMinor={summary.total_escrow_locked_minor || 0} />
          </div>
          <div className="text-xs text-ink-500 mt-1">{t('adminWallet.escrow_description')}</div>
        </div>
        <div className="card card-body">
          <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.pending_withdrawals')}</div>
          <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            <AmountDisplay amountMinor={summary.total_pending_withdrawal_minor || 0} />
          </div>
          <div className="text-xs text-ink-500 mt-1">{t('adminWallet.payout_waiting')}</div>
        </div>
      </div>

      {/* Direct User Lookup Bar */}
      <div className="card card-body">
        <div className="flex flex-col sm:flex-row gap-4 items-end justify-between">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto flex-1 max-w-xl">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
              <Input
                placeholder={t('adminWallet.lookup_placeholder')}
                value={searchUserId}
                onChange={(e) => setSearchUserId(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button type="submit" disabled={!isAdmin}>
              {t('adminWallet.inspect_wallet')}
            </Button>
          </form>

          {targetUserId && (
            <div className="flex items-center gap-2 px-4 py-2.5 bg-ink-50 rounded-lg border border-ink-100">
              <User size={18} className="text-brand-700" />
              <div>
                <div className="font-medium text-sm text-navy-900">{w.user_name || targetUserId}</div>
                <div className="text-xs text-ink-500">
                  {w.user_email ? `${w.user_email}${w.user_type ? ` · ${w.user_type}` : ''}` : t('adminWallet.target_wallet')}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Error State */}
      {targetUserId && walletQuery.isError && (
        <div className="card card-body border border-rose-200 bg-rose-50 text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm">
            <AlertTriangle size={18} className="text-rose-600 shrink-0" />
            <span>
              {walletQuery.error?.response?.data?.error?.message ||
                walletQuery.error?.message ||
                t('adminWallet.wallet_load_failed')}
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => walletQuery.refetch()}>
            {t('adminWallet.retry')}
          </Button>
        </div>
      )}

      {/* Selected User Inspector */}
      {targetUserId && walletLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      )}

      {targetUserId && !walletLoading && !walletQuery.isError && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card card-body">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.available_balance')}</div>
                  <div className="text-xs text-ink-500">{t('adminWallet.liquid_withdrawable')}</div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Wallet size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold text-navy-900 mt-2 tabular-nums">
                <AmountDisplay amountMinor={availableMinor} />
              </div>
            </div>

            <div className="card card-body">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.escrow_locked')}</div>
                  <div className="text-xs text-ink-500">{t('adminWallet.fiduciary_custody')}</div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Shield size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold text-navy-900 mt-2 tabular-nums">
                <AmountDisplay amountMinor={escrowLocked} />
              </div>
            </div>

            <div className="card card-body">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.pending_payout')}</div>
                  <div className="text-xs text-ink-500">{t('adminWallet.withdrawals_in_flight')}</div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Clock size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold text-navy-900 mt-2 tabular-nums">
                <AmountDisplay amountMinor={pendingWithdrawal} />
              </div>
            </div>

            <div className="card card-body">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-ink-500">{t('adminWallet.lifetime_earnings')}</div>
                  <div className="text-xs text-ink-500">{t('adminWallet.cumulative_settled')}</div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                  <TrendingUp size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold text-navy-900 mt-2 tabular-nums">
                <AmountDisplay amountMinor={lifetimeEarned} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="p-4 border-b border-ink-200 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <Wallet className="text-brand-700" size={20} />
                <div>
                  <h2 className="font-semibold text-navy-900">{t('adminWallet.wallet_controls')}</h2>
                  <p className="text-xs text-ink-500">
                    {t('adminWallet.user_kyc_status', { user: w.user_name || resolvedUserId, kyc: w.kyc_status || 'unverified', status: walletStatusLabel })}
                  </p>
                </div>
              </div>
              <Badge tone={walletStatus === 'frozen' ? 'danger' : 'success'} className="uppercase tracking-wide">
                {walletStatusLabel}
              </Badge>
            </div>

            {reconcileResult && (
              <div className={`mx-4 mt-4 p-3 rounded-lg border text-xs flex items-center justify-between ${
                reconcileResult.drift_minor === 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}>
                <span>
                  {t('adminWallet.reconcile_result', { cached: (reconcileResult.cached_minor / 100).toFixed(2), ledger: (reconcileResult.ledger_minor / 100).toFixed(2), drift: (reconcileResult.drift_minor / 100).toFixed(2), count: reconcileResult.transactions })}
                </span>
              </div>
            )}

            <div className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {walletStatus === 'frozen' ? (
                <Button onClick={handleUnfreeze} disabled={unfreeze.isPending} className="bg-emerald-600 hover:bg-emerald-700 text-white w-full">
                  {unfreeze.isPending ? t('adminWallet.unfreezing') : <><Lock size={14} className="mr-2" />{t('adminWallet.unfreeze_wallet')}</>}
                </Button>
              ) : (
                <Button onClick={handleFreeze} disabled={freeze.isPending} className="bg-rose-600 hover:bg-rose-700 text-white w-full">
                  {freeze.isPending ? t('adminWallet.freezing') : <><AlertTriangle size={14} className="mr-2" />{t('adminWallet.freeze_wallet')}</>}
                </Button>
              )}

              <Button onClick={() => setShowAdjustForm((v) => !v)} className="w-full">
                <CreditCard size={14} className="mr-2" /> {t('adminWallet.adjust_balance')}
              </Button>

              <Button variant="ghost" onClick={handleReconcileOne} disabled={reconcileOne.isPending} className="w-full">
                <CheckCircle2 size={14} className="mr-2 text-emerald-600" />
                {reconcileOne.isPending ? t('adminWallet.checking') : t('adminWallet.reconcile_ledger')}
              </Button>

              <Button
                variant="ghost"
                onClick={() => { walletQuery.refetch(); txnsQuery.refetch(); }}
                disabled={walletQuery.isFetching}
                className="w-full"
              >
                <RefreshCw size={14} className={`mr-2 ${walletQuery.isFetching ? 'animate-spin' : ''}`} />
                {t('common.refresh')}
              </Button>
            </div>
          </div>

          {showAdjustForm && (
            <div className="card">
              <div className="p-4 border-b border-ink-200 flex items-center justify-between">
                <h3 className="font-semibold text-navy-900 flex items-center gap-2">
                  <CreditCard size={16} className="text-brand-700" />
                  {t('adminWallet.adjust_wallet_balance')}
                </h3>
              </div>
              <div className="p-4">
                <form onSubmit={handleAdjust} className="grid gap-4 sm:grid-cols-3 items-end">
                  <div>
                    <label className="label block text-sm font-medium text-ink-700 mb-1">{t('adminWallet.type')}</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAdjustType('credit')}
                        className={`p-2 rounded-lg border text-sm font-semibold transition-colors ${adjustType === 'credit' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'}`}
                      >
                        {t('adminWallet.credit')} (+)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdjustType('debit')}
                        className={`p-2 rounded-lg border text-sm font-semibold transition-colors ${adjustType === 'debit' ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'}`}
                      >
                        {t('adminWallet.debit')} (−)
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="label block text-sm font-medium text-ink-700 mb-1">{t('adminWallet.amount_etb')}</label>
                    <Input type="number" step="0.01" min="0.01" value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} placeholder={t('adminWallet.amount_placeholder')} required />
                  </div>
                  <div>
                    <label className="label block text-sm font-medium text-ink-700 mb-1">{t('adminWallet.reason_required')}</label>
                    <Input type="text" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder={t('adminWallet.reason_placeholder')} required />
                  </div>
                  <div className="sm:col-span-3 flex gap-2">
                    <Button type="submit" disabled={adjust.isPending || !adjustAmount || !adjustReason}>
                      {adjust.isPending ? t('adminWallet.processing') : t('adminWallet.confirm_adjustment', { type: t(`adminWallet.${adjustType}`) })}
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setShowAdjustForm(false)}>{t('common.cancel')}</Button>
                  </div>
                </form>
                <p className="text-xs text-ink-500 mt-3">
                  {t('adminWallet.adjustment_audit')}
                </p>
              </div>
            </div>
          )}

          {/* Target User Immutable Ledger */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-ink-200 flex items-center justify-between">
              <h3 className="font-semibold text-navy-900">{t('adminWallet.user_ledger')}</h3>
              <span className="text-xs text-ink-500">{t('adminWallet.recent_entries', { count: txns.length })}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-ink-500 bg-slate-50 border-b border-ink-200">
                    <th className="p-3">{t('adminWallet.ref')}</th>
                    <th className="p-3">{t('adminWallet.date')}</th>
                    <th className="p-3">{t('adminWallet.type')}</th>
                    <th className="p-3">{t('adminWallet.description')}</th>
                    <th className="p-3 text-right">{t('adminWallet.amount')}</th>
                    <th className="p-3 text-right">{t('adminWallet.balance_after')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {txnsQuery.isLoading ? (
                    <tr><td colSpan={6} className="p-6 text-center text-ink-500">{t('adminWallet.loading_ledger')}</td></tr>
                  ) : txns.length === 0 ? (
                    <tr><td colSpan={6} className="p-6 text-center text-ink-500">{t('adminWallet.no_transactions')}</td></tr>
                  ) : (
                    txns.map((t) => (
                      <tr key={t._id || t.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono text-xs text-ink-600">{t.transaction_ref || 'WTX'}</td>
                        <td className="p-3 text-xs text-ink-500 whitespace-nowrap">
                          {t.created_at ? new Date(t.created_at).toLocaleString() : '—'}
                        </td>
                        <td className="p-3"><Badge tone={t.amount_minor >= 0 ? 'success' : 'warning'}>{t.type}</Badge></td>
                        <td className="p-3 text-navy-900">{t.description}</td>
                        <td className="p-3 text-right font-semibold whitespace-nowrap">
                          <span className={t.amount_minor >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                            {t.amount_minor >= 0 ? '+' : ''}<AmountDisplay amountMinor={t.amount_minor ?? 0} />
                          </span>
                        </td>
                        <td className="p-3 text-right text-ink-700 whitespace-nowrap">
                          <AmountDisplay amountMinor={t.balance_after_minor ?? 0} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* All Platform Wallets Directory */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-ink-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-navy-900">{t('adminWallet.all_wallets', { count: dirTotal })}</h2>
            <p className="text-xs text-ink-500">{t('adminWallet.inspect_help')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder={t('adminWallet.filter_wallets')}
              value={dirSearch}
              onChange={(e) => { setDirSearch(e.target.value); setDirPage(1); }}
              className="text-xs h-9 w-48"
            />
            <select
              value={dirRole}
              onChange={(e) => { setDirRole(e.target.value); setDirPage(1); }}
              className="input text-xs h-9 py-1"
            >
              <option value="">{t('adminWallet.all_roles')}</option>
              <option value="customer">{t('adminWallet.role_customer')}</option>
              <option value="lawyer">{t('adminWallet.role_lawyer')}</option>
              <option value="admin">{t('adminWallet.role_admin')}</option>
            </select>
            <select
              value={dirStatus}
              onChange={(e) => { setDirStatus(e.target.value); setDirPage(1); }}
              className="input text-xs h-9 py-1"
            >
              <option value="">{t('adminWallet.all_statuses')}</option>
              <option value="active">{t('adminWallet.status_active')}</option>
              <option value="frozen">{t('adminWallet.status_frozen')}</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-ink-500 bg-slate-50 border-b border-ink-200">
                <th className="p-3">{t('adminWallet.user')}</th>
                <th className="p-3">{t('adminWallet.role_kyc')}</th>
                <th className="p-3 text-right">{t('adminWallet.available')}</th>
                <th className="p-3 text-right">{t('adminWallet.escrow')}</th>
                <th className="p-3 text-right">{t('adminWallet.pending')}</th>
                <th className="p-3">{t('common.status')}</th>
                <th className="p-3 text-right">{t('common.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {allWalletsQ.isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center text-ink-500">{t('adminWallet.loading_wallets')}</td></tr>
              ) : directoryItems.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-ink-500">{t('adminWallet.no_matches')}</td></tr>
              ) : (
                directoryItems.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50">
                    <td className="p-3">
                      <div className="font-medium text-navy-900">{row.user_name}</div>
                      <div className="text-xs text-ink-500">{row.user_email || row.user_id}</div>
                    </td>
                    <td className="p-3">
                      <span className="chip chip-archived capitalize mr-1.5">{row.user_type}</span>
                      <span className="text-xs text-ink-500 capitalize">{row.kyc_status}</span>
                    </td>
                    <td className="p-3 text-right font-semibold text-navy-900 tabular-nums">
                      <AmountDisplay amountMinor={row.available_minor || 0} />
                    </td>
                    <td className="p-3 text-right text-blue-700 tabular-nums">
                      <AmountDisplay amountMinor={row.escrow_locked_minor || 0} />
                    </td>
                    <td className="p-3 text-right text-amber-700 tabular-nums">
                      <AmountDisplay amountMinor={row.pending_withdrawal_minor || 0} />
                    </td>
                    <td className="p-3">
                      <Badge tone={row.status === 'frozen' ? 'danger' : 'success'} className="capitalize">
                        {t(row.status === 'frozen' ? 'adminWallet.status_frozen' : 'adminWallet.status_active')}
                      </Badge>
                    </td>
                    <td className="p-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => selectWallet(row.user_id)}>
                        <Eye size={13} className="mr-1" /> {t('adminWallet.inspect_wallet')}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {dirPages > 1 && (
          <div className="border-t border-ink-100 px-4 py-3 flex items-center justify-between text-xs text-ink-500">
            <span>{t('adminWallet.page_of', { page: dirPage, pages: dirPages })}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" disabled={dirPage <= 1} onClick={() => setDirPage((p) => p - 1)}>{t('common.previous')}</Button>
              <Button size="sm" variant="ghost" disabled={dirPage >= dirPages} onClick={() => setDirPage((p) => p + 1)}>{t('common.next')}</Button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Cross-Navigation */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/app/wallet" className="card card-body hover:shadow-sm border border-ink-200 text-left">
          <div className="flex items-center gap-3">
            <Wallet size={16} className="text-brand-700" />
            <span className="font-medium text-navy-900">{t('adminWallet.own_wallet')}</span>
          </div>
        </Link>
        <Link to="/app/withdrawals" className="card card-body hover:shadow-sm border border-ink-200 text-left">
          <div className="flex items-center gap-3">
            <Banknote size={16} className="text-emerald-600" />
            <span className="font-medium text-navy-900">{t('adminWallet.all_withdrawals')}</span>
          </div>
        </Link>
        <Link to="/app/admin/treasury" className="card card-body hover:shadow-sm border border-ink-200 text-left">
          <div className="flex items-center gap-3">
            <Scale size={16} className="text-violet-600" />
            <span className="font-medium text-navy-900">{t('adminWallet.treasury_dashboard')}</span>
          </div>
        </Link>
      </div>
    </div>
  );
}
