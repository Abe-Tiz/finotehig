import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import {
  Wallet, Shield, Clock, TrendingUp, Landmark, ArrowUpRight, Lock, Scale,
  Send, Receipt, CreditCard, ShieldAlert, ShieldCheck, Download, Search, Users,
} from 'lucide-react';
import { useMyWallet, useMyTransactions } from '../../../hooks/queries/useWalletsQuery';
import { usePaymentToggle } from '../../../hooks/queries/useSettingsQuery';
import { useAuthStore } from '../../../store/authStore';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Badge } from '../../../shared/components/ui/Badge';
import { Input } from '../../../shared/components/ui/Input';

const TXN_TYPES = ['', 'topup', 'credit', 'debit', 'withdrawal', 'transfer_in', 'transfer_out', 'adjustment'];

function exportCsv(items) {
  const header = ['Reference', 'Date', 'Type', 'ReferenceType', 'Description', 'Amount_ETB', 'Balance_After_ETB'];
  const rows = items.map((e) => [
    e.transaction_ref || e._id || '',
    e.created_at || '',
    e.type || '',
    e.reference_type || '',
    `"${String(e.description || '').replace(/"/g, '""')}"`,
    ((e.amount_minor ?? 0) / 100).toFixed(2),
    ((e.balance_after_minor ?? 0) / 100).toFixed(2),
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wallet-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function WalletPage() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isLedgerRoute = pathname.endsWith('/transactions');
  const user = useAuthStore((s) => s.user);
  const wallet = useMyWallet();
  const ledger = useMyTransactions({ page: 1, page_size: 200 });
  const { data: toggleData } = usePaymentToggle();

  const [txnSearch, setTxnSearch] = useState('');
  const [txnType, setTxnType] = useState('');

  const w = wallet.data || {};
  const rawItems = useMemo(
    () => (Array.isArray(ledger.data) ? ledger.data : (ledger.data?.items ?? [])),
    [ledger.data],
  );
  const escrowItems = w.escrow_items || [];

  const roles = user?.roles || [user?.user_type];
  const isLawyer = roles.includes('lawyer');
  const isCustomer = roles.includes('customer');
  const isAdmin = roles.includes('admin');
  const isPilotMode = toggleData?.pilot_mode === true || toggleData?.global === false || w.payments_enabled === false;
  const isWalletPaused = toggleData?.wallet_enabled === false || w.wallet_enabled === false;
  const isNewWalletActivityDisabled = isPilotMode || isWalletPaused;
  const isFrozen = w.status === 'frozen';

  const available = w.available_minor ?? w.balance_minor ?? 0;
  const escrowLocked = w.escrow_locked_minor ?? w.pending_minor ?? 0;
  const pendingWithdrawal = w.pending_withdrawal_minor ?? 0;
  const lifetimeEarned = w.lifetime_earnings_minor ?? w.total_earned_minor ?? 0;

  const filteredTxns = useMemo(() => {
    const q = txnSearch.trim().toLowerCase();
    return rawItems.filter((e) => {
      if (txnType && e.type !== txnType && e.reference_type !== txnType) return false;
      if (!q) return true;
      return (
        String(e.transaction_ref || '').toLowerCase().includes(q) ||
        String(e.description || '').toLowerCase().includes(q) ||
        String(e.type || '').toLowerCase().includes(q) ||
        String(e.reference_type || '').toLowerCase().includes(q)
      );
    });
  }, [rawItems, txnSearch, txnType]);

  const roleSubtitle = isAdmin
    ? t('wallet.subtitle_admin')
    : isLawyer
      ? t('wallet.subtitle_lawyer')
      : t('wallet.subtitle_customer');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-brand-50 flex items-center justify-center">
            <Wallet size={22} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">
              {isLedgerRoute ? t('wallet.ledger_title') : t('wallet.title')}
            </h1>
            <p className="text-sm text-ink-500">{roleSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCustomer && !isNewWalletActivityDisabled && !isFrozen && (
            <Link to="/app/wallet/topup" className="btn btn-primary inline-flex items-center gap-1.5">
              <Landmark size={16} /> {t('wallet.top_up')}
            </Link>
          )}
          {(isCustomer || isLawyer) && !isNewWalletActivityDisabled && !isFrozen && (
            <Link to="/app/wallet/transfer" className="btn btn-ghost inline-flex items-center gap-1.5">
              <Send size={15} /> {t('wallet.transfer')}
            </Link>
          )}
          {isLawyer && (
            <Link to="/app/withdrawals/new" className="btn btn-primary inline-flex items-center gap-1.5">
              <ArrowUpRight size={16} /> {t('wallet.request_payout')}
            </Link>
          )}
          {isAdmin && (
            <>
              <Link to="/app/admin/wallets" className="btn btn-primary inline-flex items-center gap-1.5">
                <Users size={15} /> {t('wallet.wallet_management')}
              </Link>
              <Link to="/app/admin/treasury" className="btn btn-ghost inline-flex items-center gap-1.5">
                <Scale size={15} /> {t('wallet.treasury')}
              </Link>
            </>
          )}
          <Link to="/app/payments" className="btn btn-ghost inline-flex items-center gap-1.5">
            <CreditCard size={15} /> {t('wallet.payments')}
          </Link>
          <Link to="/app/invoices" className="btn btn-ghost inline-flex items-center gap-1.5">
            <Receipt size={15} /> {t('wallet.invoices')}
          </Link>
        </div>
      </div>

      {/* Pilot Mode Banner (FR-59) */}
      {isNewWalletActivityDisabled && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between gap-3 text-sm flex-wrap">
          <div className="flex items-center gap-3">
            <ShieldAlert size={18} className="text-amber-600 shrink-0" />
            <div>
              <span className="font-bold">{isWalletPaused ? t('wallet.paused_title') : t('wallet.pilot_title')}</span>{' '}
              {isWalletPaused ? t('wallet.paused_message') : t('wallet.pilot_message')}
            </div>
          </div>
          {isAdmin && (
            <Link to="/app/admin/payment-toggle" className="btn btn-ghost btn-sm">
              Payment Toggle
            </Link>
          )}
        </div>
      )}

      {/* Frozen Wallet Banner (FR-58) */}
      {isFrozen && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-center gap-3 text-sm">
          <Lock size={18} className="text-rose-600 shrink-0" />
          <div>
            <span className="font-bold">Wallet Frozen:</span>{' '}
            {w.frozen_reason || 'Contact compliance support for reconciliation.'}
          </div>
        </div>
      )}

      {(wallet.isError || ledger.isError) && (
        <div className="card card-body text-sm text-danger-600">
          Failed to load wallet data: {(wallet.error || ledger.error)?.message}
        </div>
      )}

      {/* Balance Compartments */}
      {wallet.isLoading ? (
        <Skeleton className="h-32" />
      ) : wallet.isError ? null : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <BalanceCard
              label={isAdmin ? 'Admin / Treasury Wallet' : 'Available Balance'}
              subtitle={isLawyer ? 'Withdrawable & spendable' : 'Liquid ETB balance'}
              amountMinor={available}
              icon={Wallet}
              tone="bg-emerald-50 text-emerald-600"
            />
            <BalanceCard
              label="In Escrow (Protected)"
              subtitle={isLawyer ? 'Client retainers awaiting release' : 'Locked until service completion'}
              amountMinor={escrowLocked}
              icon={Shield}
              tone="bg-blue-50 text-blue-600"
            />
            <BalanceCard
              label="Pending Payout"
              subtitle="In-flight bank/mobile money transfers"
              amountMinor={pendingWithdrawal}
              icon={Clock}
              tone="bg-amber-50 text-amber-600"
            />
            <BalanceCard
              label={isCustomer ? 'Settled Custody / Spend' : 'Lifetime Earnings'}
              subtitle={isLawyer ? '90% net after 10% platform fee' : 'Cumulative settled volume'}
              amountMinor={lifetimeEarned}
              icon={TrendingUp}
              tone="bg-violet-50 text-violet-600"
            />
          </div>

          {/* KYC Tier & Limits strip (SRS FR-55) */}
          <div className="card card-body flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                w.kyc_status === 'approved' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
              }`}>
                <ShieldCheck size={18} />
              </div>
              <div>
                <div className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                  KYC &amp; Transaction Limits
                  <Badge tone={w.kyc_status === 'approved' ? 'success' : 'warning'} className="capitalize">
                    {w.kyc_status || 'unverified'}
                  </Badge>
                </div>
                <p className="text-xs text-ink-500">
                  Single transaction limit:{' '}
                  <strong className="text-navy-900">
                    <AmountDisplay amountMinor={w.single_tx_limit_minor ?? 500_000} />
                  </strong>
                  {' · '}Daily limit:{' '}
                  <strong className="text-navy-900">
                    <AmountDisplay amountMinor={w.daily_limit_minor ?? 1_000_000} />
                  </strong>
                </p>
              </div>
            </div>
            {w.kyc_status !== 'approved' && !isAdmin && (
              <Link to="/app/kyc" className="btn btn-ghost btn-sm">
                Complete KYC to Increase Limits →
              </Link>
            )}
          </div>
        </>
      )}

      {/* Active Escrow Custody Table (shown on main Wallet view) */}
      {!isLedgerRoute && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-ink-200 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Scale size={18} className="text-blue-600" />
              <div>
                <h2 className="font-semibold text-navy-900">Escrow Custody Breakdown</h2>
                <p className="text-xs text-ink-500">Live fiduciary retainers held in tri-party escrow protection.</p>
              </div>
            </div>
            {isCustomer && (
              <Link to="/app/service-offerings/requests/me" className="text-xs text-brand-700 hover:underline">
                Manage My Requests →
              </Link>
            )}
            {isLawyer && (
              <Link to="/app/service-offerings/requests" className="text-xs text-brand-700 hover:underline">
                Manage Client Requests →
              </Link>
            )}
            {isAdmin && (
              <Link to="/app/admin/wallets" className="text-xs text-brand-700 hover:underline">
                Inspect User Wallets →
              </Link>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-ink-500 bg-slate-50 border-b border-ink-200">
                  <th className="p-3">Engagement</th>
                  <th className="p-3">Parties</th>
                  <th className="p-3">Escrow Status</th>
                  <th className="p-3">Service Stage</th>
                  <th className="p-3 text-right">Custody Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {wallet.isLoading || wallet.isError ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-ink-500">
                      {wallet.isLoading ? 'Loading escrow records…' : 'Escrow records unavailable.'}
                    </td>
                  </tr>
                ) : escrowItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-ink-500">
                      No active or historical escrow retainers found.
                    </td>
                  </tr>
                ) : (
                  escrowItems.map((es) => (
                    <tr key={es.id || es._id} className="hover:bg-slate-50">
                      <td className="p-3 font-medium text-navy-900">{es.offering_title}</td>
                      <td className="p-3 text-xs text-ink-600">
                        <div>Client: {es.customer_name}</div>
                        <div>Advocate: {es.lawyer_name}</div>
                      </td>
                      <td className="p-3">
                        <Badge
                          tone={
                            es.escrow_status === 'released'
                              ? 'success'
                              : es.escrow_status === 'disputed'
                                ? 'danger'
                                : 'info'
                          }
                        >
                          {es.escrow_status === 'held' ? 'In Escrow' : es.escrow_status}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge tone="default">{es.service_status}</Badge>
                      </td>
                      <td className="p-3 text-right font-semibold text-navy-900">
                        <AmountDisplay amountMinor={es.amount_minor || 0} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Double-Entry Ledger Table */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-ink-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-navy-900">Immutable Double-Entry Ledger</h2>
            <p className="text-xs text-ink-500">
              All top-ups, invoice settlements, escrow releases, transfers, and withdrawals ({filteredTxns.length} shown).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {w.last_reconciled_at && (
              <Badge tone="success">
                Reconciled: {new Date(w.last_reconciled_at).toLocaleDateString()}
              </Badge>
            )}
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-500" />
              <Input
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                placeholder="Search ref or description…"
                className="pl-8 text-xs h-8 w-44"
              />
            </div>
            <select
              value={txnType}
              onChange={(e) => setTxnType(e.target.value)}
              className="input text-xs h-8 py-1"
            >
              {TXN_TYPES.map((t) => (
                <option key={t} value={t}>{t ? t.replace(/_/g, ' ') : 'All types'}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => exportCsv(filteredTxns)}
              disabled={filteredTxns.length === 0}
              className="btn btn-ghost btn-sm text-xs inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Download size={13} /> Export CSV
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-ink-500 bg-slate-50 border-b border-ink-200">
                <th className="p-3">Ref</th>
                <th className="p-3">Date</th>
                <th className="p-3">Type</th>
                <th className="p-3">Description</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3 text-right">Balance After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {ledger.isLoading || ledger.isError ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-ink-500">
                    {ledger.isLoading ? 'Loading transactions…' : 'Transactions unavailable.'}
                  </td>
                </tr>
              ) : filteredTxns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-ink-500">
                    No ledger transactions match your filters.
                  </td>
                </tr>
              ) : (
                filteredTxns.map((e) => (
                  <tr key={e.id || e._id} className="hover:bg-slate-50">
                    <td className="p-3 font-mono text-xs text-ink-600">
                      {e.transaction_ref || 'WTX'}
                    </td>
                    <td className="p-3 text-ink-500 whitespace-nowrap">
                      {e.created_at ? new Date(e.created_at).toLocaleString() : ''}
                    </td>
                    <td className="p-3">
                      <Badge tone={e.amount_minor >= 0 ? 'success' : 'warning'}>
                        {e.reference_type || e.type}
                      </Badge>
                    </td>
                    <td className="p-3 text-navy-900">{e.description}</td>
                    <td className="p-3 text-right font-semibold whitespace-nowrap">
                      <span className={e.amount_minor >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                        {e.amount_minor >= 0 ? '+' : ''}
                        <AmountDisplay amountMinor={e.amount_minor ?? 0} />
                      </span>
                    </td>
                    <td className="p-3 text-right font-medium text-ink-700 whitespace-nowrap">
                      <AmountDisplay amountMinor={e.balance_after_minor ?? 0} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function BalanceCard({ label, subtitle, amountMinor, icon: Icon, tone }) {
  return (
    <div className="card card-body">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold uppercase text-ink-500">{label}</div>
        {Icon && (
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tone}`}>
            <Icon size={16} />
          </div>
        )}
      </div>
      <div className="text-2xl font-bold text-navy-900 mt-2 tabular-nums">
        <AmountDisplay amountMinor={amountMinor || 0} />
      </div>
      {subtitle && <div className="text-[11px] text-ink-500 mt-1">{subtitle}</div>}
    </div>
  );
}
