import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Wallet, Shield, Receipt, Banknote, ArrowRight, TrendingUp,
  CheckCircle2, Clock, Scale, AlertCircle, Users,
} from 'lucide-react';
import { useMyWallet, useAllWallets } from '../../../hooks/queries/useWalletsQuery';
import { useInvoices } from '../../../hooks/queries/useInvoicesQuery';
import { useWithdrawals } from '../../../hooks/queries/useWithdrawalsQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Badge } from '../../../shared/components/ui/Badge';
import { api } from '../../../api/client';

function formatDestination(wd) {
  const d = wd.destination_details;
  if (d && typeof d === 'object') {
    const label = [d.bank_name || d.provider, d.account_number || d.phone || d.account].filter(Boolean).join(' · ');
    if (label) return label;
  }
  return wd.account_number || wd.destination_label || 'Account verified';
}

export default function FinanceDashboard() {
  const qc = useQueryClient();
  const wallet = useMyWallet();
  const allWallets = useAllWallets({ page: 1, page_size: 1 });
  const invoices = useInvoices({ page: 1, page_size: 20 });
  const withdrawals = useWithdrawals({ page: 1, page_size: 20 });
  const escrow = useQuery({
    queryKey: ['admin-escrow-cases'],
    queryFn: async () => (await api.get('/payments/escrow')).data?.data?.items || [],
  });

  const w = wallet.data || {};
  const summary = allWallets.data?.summary || {};
  const invList = invoices.data?.items || [];
  const wdList = withdrawals.data?.items || [];

  const paidRevenueMinor = invList
    .filter((i) => i.status === 'paid')
    .reduce((acc, i) => acc + Math.max(0, (i.total_minor || i.amount_minor || 0) - (i.refunded_minor || 0)), 0);

  const pendingWithdrawals = wdList.filter((x) => x.status === 'pending' || x.status === 'requested');
  const pendingWithdrawalsMinor = pendingWithdrawals.reduce((acc, x) => acc + (x.amount_minor || 0), 0);

  const totalFloatMinor = summary.total_available_minor ?? w.balance_minor ?? 0;
  const totalEscrowMinor = summary.total_escrow_locked_minor ?? w.escrow_locked_minor ?? 0;

  const isLoading = wallet.isLoading || invoices.isLoading || withdrawals.isLoading;

  const decideEscrow = async (row, decision) => {
    const ruling_notes = window.prompt(`Write the reasoned ruling for ${decision} (10–2000 characters):`);
    if (!ruling_notes || ruling_notes.trim().length < 10) return;
    const body = { decision, ruling_notes: ruling_notes.trim() };
    if (decision === 'split') {
      const entered = window.prompt('What percentage should be released to the advocate? Enter 0–100:', '50');
      if (entered === null) return;
      body.lawyer_split_pct = Number(entered);
      if (!Number.isFinite(body.lawyer_split_pct) || body.lawyer_split_pct < 0 || body.lawyer_split_pct > 100) {
        toast.error('Enter a percentage from 0 to 100.');
        return;
      }
    }
    try {
      await api.post(`/payments/escrow/${row._id}/arbitrate`, body);
      toast.success(`Escrow ruling recorded: ${decision}.`);
      qc.invalidateQueries(['admin-escrow-cases']);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Could not record the escrow ruling.');
    }
  };

  const retryEscrowFunding = async (row) => {
    try {
      await api.post(`/payments/escrow/${row._id}/retry-funding`);
      toast.success('Escrow funds are now recorded as held.');
      qc.invalidateQueries(['admin-escrow-cases']);
      qc.invalidateQueries(['wallet']);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Escrow still needs reconciliation.');
      qc.invalidateQueries(['admin-escrow-cases']);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Finance, Treasury &amp; Escrow Dashboard</h1>
          <p className="text-sm text-ink-500 mt-1">
            Platform wallet float, escrow custody, one-time invoicing, and payout approvals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/admin/wallets" className="btn btn-ghost inline-flex items-center gap-1.5">
            <Users size={15} /> All Wallets
          </Link>
          <Link to="/app/payments" className="btn btn-ghost">Payments &amp; Refunds</Link>
          <Link to="/app/invoices" className="btn btn-ghost">All Invoices</Link>
          <Link to="/app/withdrawals" className="btn btn-primary">Manage Payouts</Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card card-body">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-ink-500">Platform Wallet Float</span>
              <div className="w-9 h-9 rounded-lg bg-accent-50 text-accent-700 flex items-center justify-center">
                <Wallet size={18} />
              </div>
            </div>
            <div className="text-2xl font-bold text-navy-900 mt-2">
              <AmountDisplay amountMinor={totalFloatMinor} />
            </div>
            <Link to="/app/admin/wallets" className="text-xs text-brand-700 hover:underline mt-2 inline-flex items-center gap-1">
              Manage {summary.total_wallets ?? 0} wallets <ArrowRight size={12} />
            </Link>
          </div>

          <div className="card card-body">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-ink-500">Escrow Held</span>
              <div className="w-9 h-9 rounded-lg bg-navy-50 text-navy-600 flex items-center justify-center">
                <Shield size={18} />
              </div>
            </div>
            <div className="text-2xl font-bold text-navy-900 mt-2">
              <AmountDisplay amountMinor={totalEscrowMinor} />
            </div>
            <span className="text-xs text-ink-500 mt-2">Protected client retainers</span>
          </div>

          <div className="card card-body">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-ink-500">Pending Payouts</span>
              <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-800 flex items-center justify-center">
                <Banknote size={18} />
              </div>
            </div>
            <div className="text-2xl font-bold text-navy-900 mt-2">
              <AmountDisplay amountMinor={pendingWithdrawalsMinor} />
            </div>
            <span className="text-xs text-brand-700 mt-2">{pendingWithdrawals.length} requests awaiting review</span>
          </div>

          <div className="card card-body">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-ink-500">Recent Paid Invoices</span>
              <div className="w-9 h-9 rounded-lg bg-accent-50 text-accent-800 flex items-center justify-center">
                <Receipt size={18} />
              </div>
            </div>
            <div className="text-2xl font-bold text-navy-900 mt-2">
              <AmountDisplay amountMinor={paidRevenueMinor} />
            </div>
            <span className="text-xs text-accent-700 mt-2 inline-flex items-center gap-1">
              <TrendingUp size={12} /> Immutable one-time ledger
            </span>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Pending Withdrawals Queue */}
        <div className="card">
          <div className="p-4 border-b border-ink-200 flex items-center justify-between">
            <h3 className="font-semibold text-navy-900 flex items-center gap-2">
              <Clock size={16} className="text-brand-800" />
              Pending Withdrawal Approvals
            </h3>
            <Link to="/app/withdrawals" className="text-xs text-brand-700 hover:underline">Review all</Link>
          </div>
          <div className="divide-y divide-ink-100">
            {pendingWithdrawals.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-500">
                <CheckCircle2 size={24} className="mx-auto text-accent-700 mb-2" />
                No pending withdrawal requests.
              </div>
            ) : (
              pendingWithdrawals.slice(0, 5).map((wd) => (
                <div key={wd._id || wd.id} className="p-4 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm text-navy-900 capitalize">
                      {wd.destination_type?.replace(/_/g, ' ') || wd.method || 'Bank Transfer'}
                    </div>
                    <div className="text-xs text-ink-500">{formatDestination(wd)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-sm text-navy-900">
                      <AmountDisplay amountMinor={wd.amount_minor || 0} />
                    </div>
                    <Badge tone="warning">{wd.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Invoices */}
        <div className="card">
          <div className="p-4 border-b border-ink-200 flex items-center justify-between">
            <h3 className="font-semibold text-navy-900 flex items-center gap-2">
              <Scale size={16} className="text-brand-700" />
              Recent One-Time Invoices
            </h3>
            <Link to="/app/invoices" className="text-xs text-brand-700 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-ink-100">
            {invList.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-500">
                <AlertCircle size={24} className="mx-auto text-ink-500 mb-2" />
                No recent invoices found.
              </div>
            ) : (
              invList.slice(0, 5).map((inv) => (
                <Link
                  key={inv._id || inv.id}
                  to={`/app/invoices/${inv._id || inv.id}`}
                  className="p-4 flex items-center justify-between hover:bg-ink-50/50"
                >
                  <div>
                    <div className="font-medium text-sm text-navy-900">{inv.invoice_number || 'INV'}</div>
                    <div className="text-xs text-ink-500">{inv.reference_type || inv.description || 'Legal service'}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-sm text-navy-900">
                      <AmountDisplay amountMinor={inv.total_minor || inv.amount_minor || 0} />
                    </div>
                    <Badge tone={inv.status === 'paid' ? 'success' : 'warning'}>{inv.status}</Badge>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      <section className="card">
        <div className="p-4 border-b border-ink-200 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-navy-900 flex items-center gap-2"><Shield size={16} /> Escrow Review Queue</h2>
            <p className="text-xs text-ink-500 mt-1">Monitor retainers and review disputes. Refund decisions credit the client’s platform wallet, not the original payment method.</p>
          </div>
          <Badge tone="warning">{(escrow.data || []).filter((x) => x.escrow_status === 'disputed').length} disputes</Badge>
        </div>
        {escrow.isLoading ? <div className="p-5 text-sm text-ink-500">Loading escrow cases…</div> : escrow.isError ? (
          <div className="p-5 text-sm text-navy-700">Escrow review queue is unavailable for this account.</div>
        ) : (escrow.data || []).length === 0 ? (
          <div className="p-6 text-center text-sm text-ink-500">No active escrow cases.</div>
        ) : (
          <div className="divide-y divide-ink-100">
            {escrow.data.map((row) => (
              <div key={row._id} className="p-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:justify-between">
                <div className="min-w-0">
                  <div className="font-medium text-sm text-navy-900">{row.offering_title}</div>
                  <div className="text-xs text-ink-500">{row.customer_name} · {row.lawyer_name} · <AmountDisplay amountMinor={row.price_minor} currency={row.currency} /></div>
                  {row.escrow_status === 'disputed' && <p className="mt-2 text-sm text-navy-800">Reason: {row.dispute_reason}</p>}
                  {['funding_pending', 'funding_error', 'release_processing', 'arbitration_processing'].includes(row.escrow_status) && (
                    <p className="mt-2 text-sm text-brand-800">
                      Reconciliation required before another funds action.{row.funding_error_reason ? ` ${row.funding_error_reason}` : ''}
                    </p>
                  )}
                  {['held', 'awaiting_review', 'disputed'].includes(row.escrow_status) && !row.escrow_funds_verified && (
                    <p className="mt-2 text-sm text-navy-800">Ledger does not confirm this request’s locked balance. Reconcile before making a ruling.</p>
                  )}
                  {row.escrow_status === 'disputed' && (row.dispute_evidence_urls || []).length > 0 && (
                    <div className="mt-1 text-xs text-ink-500 space-y-1">
                      {(row.dispute_evidence_urls || []).map((url, i) => <div key={`${row._id}-evidence-${i}`} className="break-all">Evidence: {url}</div>)}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={row.escrow_status === 'disputed' ? 'danger' : 'info'}>{row.escrow_status.replaceAll('_', ' ')}</Badge>
                  {row.escrow_status === 'funding_error' && (
                    <button className="btn btn-primary btn-sm" onClick={() => retryEscrowFunding(row)}>
                      Retry Funding
                    </button>
                  )}
                  {row.escrow_status === 'disputed' && row.escrow_funds_verified && <>
                    <button className="btn btn-ghost btn-sm" onClick={() => decideEscrow(row, 'release')}>Release</button>
                    <button className="btn btn-ghost btn-sm text-navy-700" onClick={() => decideEscrow(row, 'refund')}>Refund to Wallet</button>
                    <button className="btn btn-primary btn-sm" onClick={() => decideEscrow(row, 'split')}>Split</button>
                  </>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
