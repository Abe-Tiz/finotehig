import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CreditCard, ArrowDownCircle, ArrowUpCircle, CheckCircle2,
  XCircle, Clock, Search, Filter, RefreshCw, ExternalLink,
  Receipt, RotateCcw, Printer, X, Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  usePayments,
  useRefunds,
  useRequestRefund,
  useApproveRefund,
  useRejectRefund,
} from '../../../hooks/queries/usePaymentsQuery';
import { useAuthStore } from '../../../store/authStore';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(val) {
  if (!val) return '—';
  try { return new Date(val).toLocaleString(); } catch { return val; }
}

function StatusChip({ status }) {
  const { t } = useTranslation();
  const map = {
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    processed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    pending_order: 'bg-amber-50 text-amber-700 border-amber-200',
    requested: 'bg-amber-50 text-amber-700 border-amber-200',
    initiated: 'bg-blue-50 text-blue-700 border-blue-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
    rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    refunded: 'bg-purple-50 text-purple-700 border-purple-200',
  };
  const cls = map[status?.toLowerCase()] || 'bg-ink-50 text-ink-600 border-ink-200';
  const icons = {
    success: <CheckCircle2 size={12} />, completed: <CheckCircle2 size={12} />,
    paid: <CheckCircle2 size={12} />, processed: <CheckCircle2 size={12} />,
    approved: <CheckCircle2 size={12} />,
    failed: <XCircle size={12} />, cancelled: <XCircle size={12} />,
    rejected: <XCircle size={12} />,
    pending: <Clock size={12} />, pending_order: <Clock size={12} />,
    requested: <Clock size={12} />,
    initiated: <ArrowUpCircle size={12} />, processing: <ArrowUpCircle size={12} />,
    refunded: <RefreshCw size={12} />,
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {icons[status?.toLowerCase()] || null}
      {status ? t(`payments.status.${status.toLowerCase()}`, status.replace(/_/g, ' ')) : t('common.unknown')}
    </span>
  );
}

function GatewayBadge({ gateway }) {
  if (!gateway) return null;
  const map = {
    addispay: 'bg-sky-50 text-sky-700',
    wallet: 'bg-violet-50 text-violet-700',
    manual: 'bg-ink-100 text-ink-600',
  };
  const cls = map[gateway?.toLowerCase()] || 'bg-ink-100 text-ink-600';
  return (
    <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${cls} uppercase`}>
      {gateway}
    </span>
  );
}

function SummaryCard({ icon: Icon, label, value, colorCls }) {
  return (
    <div className="card p-4 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colorCls}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div>
        <p className="text-xs text-ink-500 font-medium">{label}</p>
        <p className="text-lg font-bold text-navy-900">{value}</p>
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = ['', 'success', 'pending', 'pending_order', 'initiated', 'failed', 'refunded', 'cancelled'];
const PAGE_SIZE = 20;

export default function PaymentsPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const roles = user?.roles || [user?.user_type];
  const isAdmin = roles.includes('admin') || roles.includes('finance');
  const isLawyer = roles.includes('lawyer') && !isAdmin;
  const myId = String(user?.id || user?._id || '');

  const [tab, setTab] = useState('payments'); // 'payments' | 'refunds'
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundAmountEtb, setRefundAmountEtb] = useState('');

  const { data, isLoading, isError, refetch, isFetching } = usePayments({
    page,
    page_size: PAGE_SIZE,
    ...(statusFilter ? { status: statusFilter } : {}),
  });

  const refundsQ = useRefunds();
  const reqRefund = useRequestRefund();
  const approveRefund = useApproveRefund();
  const rejectRefund = useRejectRefund();

  const refundItems = Array.isArray(refundsQ.data) ? refundsQ.data : (refundsQ.data?.items ?? []);

  const items = useMemo(() => {
    const raw = Array.isArray(data) ? data : (data?.items ?? []);
    if (!search.trim()) return raw;
    const q = search.toLowerCase();
    return raw.filter(
      (p) =>
        p.payment_reference?.toLowerCase().includes(q) ||
        p.gateway?.toLowerCase().includes(q) ||
        p.status?.toLowerCase().includes(q) ||
        String(p.amount ?? '').includes(q) ||
        p.service_request_id?.toLowerCase().includes(q),
    );
  }, [data, search]);

  const total = data?.total ?? items.length;
  const pages = data?.pages ?? Math.max(1, Math.ceil(total / PAGE_SIZE));

  const stats = useMemo(() => {
    const allItems = Array.isArray(data) ? data : (data?.items ?? []);
    const successful = allItems.filter((p) => ['success', 'completed', 'paid'].includes(p.status?.toLowerCase()));
    const totalEtb = successful.reduce((acc, p) => acc + (parseFloat(p.amount) || (p.amount_minor || 0) / 100), 0);
    const pending = allItems.filter((p) => ['pending', 'pending_order', 'initiated', 'processing'].includes(p.status?.toLowerCase()));
    return { total: allItems.length, successful: successful.length, totalEtb, pending: pending.length };
  }, [data]);

  const openRefundModal = (p) => {
    const etb = p.amount_minor != null ? (p.amount_minor / 100).toFixed(2) : String(parseFloat(p.amount || 0).toFixed(2));
    setRefundTarget(p);
    setRefundAmountEtb(etb);
    setRefundReason('');
  };

  const submitRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    const minor = Math.round((Number(refundAmountEtb) || 0) * 100);
    if (minor <= 0 || refundReason.trim().length < 3) {
      toast.error(t('payments.valid_refund_details'));
      return;
    }
    try {
      await reqRefund.mutateAsync({
        payment_id: refundTarget._id || refundTarget.id,
        amount_minor: minor,
        reason: refundReason.trim(),
      });
      toast.success(t('payments.refund_submitted'));
      setRefundTarget(null);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('payments.refund_request_failed'));
    }
  };

  const onApproveRefund = async (id) => {
    try {
      await approveRefund.mutateAsync(id);
      toast.success(t('payments.refund_approved'));
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('payments.refund_approve_failed'));
    }
  };

  const onRejectRefund = async (id) => {
    const reason = window.prompt(t('payments.rejection_reason'), t('payments.refund_policy_default'));
    if (!reason || reason.trim().length < 3) return;
    try {
      await rejectRefund.mutateAsync({ id, reason: reason.trim() });
      toast.success(t('payments.refund_rejected'));
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('payments.refund_reject_failed'));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('payments.title')}</h1>
          <p className="text-sm text-ink-500">
            {isAdmin
              ? t('payments.admin_subtitle')
              : isLawyer
                ? t('payments.lawyer_subtitle')
                : t('payments.customer_subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white border border-ink-200 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setTab('payments')}
              className={`px-3 py-1 rounded text-sm font-medium ${tab === 'payments' ? 'bg-navy-900 text-white' : 'text-ink-600'}`}
            >
              {t('payments.payments_tab')}
            </button>
            <button
              type="button"
              onClick={() => setTab('refunds')}
              className={`px-3 py-1 rounded text-sm font-medium ${tab === 'refunds' ? 'bg-navy-900 text-white' : 'text-ink-600'}`}
            >
              {t('payments.refunds_count', { count: refundItems.length })}
            </button>
          </div>
          <button
            onClick={() => { refetch(); refundsQ.refetch(); }}
            disabled={isFetching}
            className="btn btn-ghost flex items-center gap-2 text-sm"
          >
            <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
            {t('common.refresh')}
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard
          icon={CreditCard}
          label={t('payments.total_transactions')}
          value={stats.total}
          colorCls="bg-gradient-to-br from-navy-700 to-navy-900"
        />
        <SummaryCard
          icon={CheckCircle2}
          label={t('payments.successful')}
          value={stats.successful}
          colorCls="bg-gradient-to-br from-emerald-500 to-emerald-700"
        />
        <SummaryCard
          icon={Clock}
          label={t('payments.pending')}
          value={stats.pending}
          colorCls="bg-gradient-to-br from-amber-500 to-amber-600"
        />
        <SummaryCard
          icon={ArrowDownCircle}
          label={t(isLawyer ? 'payments.received_etb' : 'payments.volume_etb')}
          value={`${stats.totalEtb.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          colorCls="bg-gradient-to-br from-indigo-500 to-indigo-700"
        />
      </div>

      {tab === 'payments' ? (
        <>
          {/* Filters */}
          <div className="card p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
              <input
                type="text"
                placeholder={t('payments.search_placeholder')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="input pl-9 w-full text-sm"
              />
            </div>
            <div className="relative">
              <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500 pointer-events-none" />
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="input pl-9 pr-8 text-sm appearance-none"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s ? t(`payments.status.${s}`, s.replace(/_/g, ' ')) : t('common.all_statuses')}</option>
                ))}
              </select>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-14" />)}
            </div>
          ) : isError ? (
            <EmptyState
              title={t('payments.load_failed')}
              description={t('common.refresh_connection_hint')}
              action={{ label: t('common.retry'), onClick: () => refetch() }}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title={t('payments.no_payments')}
              description={search || statusFilter ? t('common.adjust_filters') : t('payments.no_transactions')}
            />
          ) : (
            <div className="card overflow-hidden">
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-ink-50 border-b border-ink-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-500 uppercase tracking-wider">{t('common.reference')}</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-500 uppercase tracking-wider">{t('common.amount')}</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-500 uppercase tracking-wider">{t('payments.gateway')}</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-500 uppercase tracking-wider">{t('common.status')}</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-500 uppercase tracking-wider">{t('payments.direction')}</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-ink-500 uppercase tracking-wider">{t('common.date')}</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-ink-500 uppercase tracking-wider">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {items.map((p) => {
                      const id = p._id || p.id;
                      const isIncoming = isLawyer && String(p.lawyer_id) === myId && String(p.user_id) !== myId;
                      return (
                        <tr key={id} className="hover:bg-ink-50/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-mono text-xs text-navy-700 max-w-[160px] truncate" title={p.payment_reference}>
                              {p.payment_reference || id?.slice(-8) || '—'}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-navy-900">
                            {p.amount_minor != null
                              ? <AmountDisplay amountMinor={p.amount_minor} currency={p.currency || 'ETB'} />
                              : <span>{parseFloat(p.amount || 0).toFixed(2)} {p.currency || 'ETB'}</span>
                            }
                          </td>
                          <td className="px-4 py-3">
                            <GatewayBadge gateway={p.gateway || p.method} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusChip status={p.status} />
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className={isIncoming ? 'text-emerald-700 font-semibold' : 'text-ink-600'}>
                              {isAdmin ? (p.service_request_id ? t('payments.service') : t('payments.invoice')) : isIncoming ? t('payments.received') : t('payments.paid')}
                            </span>
                            {p.service_request_id && (
                              <a
                                href={`/app/service-offerings/requests/${p.service_request_id}`}
                                className="ml-2 text-primary-600 hover:underline inline-flex items-center gap-0.5"
                              >
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-500">
                            {fmtDate(p.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                            <Link to={`/app/payments/${id}`} className="btn btn-ghost btn-sm text-xs">Detail</Link>
                            <button
                              type="button"
                              onClick={() => setReceiptPayment(p)}
                              className="btn btn-ghost btn-sm text-xs inline-flex items-center gap-1"
                            >
                              <Receipt size={12} /> {t('payments.receipt')}
                            </button>
                            {p.status === 'success' && !isIncoming && (
                              <button
                                type="button"
                                onClick={() => openRefundModal(p)}
                                className="btn btn-ghost btn-sm text-xs text-amber-700 inline-flex items-center gap-1"
                              >
                                <RotateCcw size={12} /> {t('payments.refund')}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-ink-100">
                {items.map((p) => {
                  const id = p._id || p.id;
                  return (
                    <div key={id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-navy-900">
                          {p.amount_minor != null
                            ? <AmountDisplay amountMinor={p.amount_minor} currency={p.currency || 'ETB'} />
                            : <span>{parseFloat(p.amount || 0).toFixed(2)} {p.currency || 'ETB'}</span>
                          }
                        </span>
                        <StatusChip status={p.status} />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <GatewayBadge gateway={p.gateway || p.method} />
                          <span className="font-mono text-xs text-ink-500 truncate max-w-[140px]">
                            {p.payment_reference || id?.slice(-8)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(p)}
                          className="text-xs text-brand-700 font-medium"
                        >
                          {t('payments.receipt')}
                        </button>
                      </div>
                      <p className="text-xs text-ink-500">{fmtDate(p.created_at)}</p>
                    </div>
                  );
                })}
              </div>

              {pages > 1 && (
                <div className="border-t border-ink-100 px-4 py-3 flex items-center justify-between">
                  <p className="text-sm text-ink-500">{t('common.page_of_total', { page, pages, total })}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="btn btn-ghost btn-sm text-xs disabled:opacity-40"
                    >
                      {t('common.previous')}
                    </button>
                    <button
                      onClick={() => setPage((p) => Math.min(pages, p + 1))}
                      disabled={page === pages}
                      className="btn btn-ghost btn-sm text-xs disabled:opacity-40"
                    >
                      {t('common.next')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* Refunds Tab (FR-40) */
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-ink-200 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-navy-900">{t('payments.refund_requests')}</h2>
              <p className="text-xs text-ink-500">{t('payments.refunds_credit_note')}</p>
            </div>
          </div>
          {refundsQ.isLoading ? (
            <div className="p-6"><Skeleton className="h-32" /></div>
          ) : refundItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-500">{t('payments.no_refunds')}</div>
          ) : (
            <div className="divide-y divide-ink-100">
              {refundItems.map((r) => (
                <div key={r._id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-navy-900">
                      <AmountDisplay amountMinor={r.amount_minor || 0} currency={r.currency || 'ETB'} />
                    </div>
                    <div className="text-xs text-ink-500 mt-0.5">
                      {t('payments.payment_ref')}: <span className="font-mono">{r.payment_reference || r.payment_id}</span>
                      {' · '}{fmtDate(r.created_at)}
                    </div>
                    <div className="text-xs text-ink-700 mt-1">{t('common.reason')}: {r.reason}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusChip status={r.status} />
                    {isAdmin && r.status === 'requested' && (
                      <>
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => onApproveRefund(r._id)}
                          disabled={approveRefund.isPending}
                        >
                          <Check size={13} className="mr-1" /> {t('common.approve')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 bg-rose-50 hover:bg-rose-100"
                          onClick={() => onRejectRefund(r._id)}
                          disabled={rejectRefund.isPending}
                        >
                          <X size={13} className="mr-1" /> {t('common.reject')}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Payment Receipt Modal (FR-41) */}
      {receiptPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 backdrop-blur-sm p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setReceiptPayment(null); }}
        >
          <div className="bg-white rounded-2xl border border-ink-200 shadow-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-ink-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-navy-900">
                <Receipt size={18} className="text-brand-700" /> {t('payments.payment_receipt')}
              </div>
              <button type="button" onClick={() => setReceiptPayment(null)} aria-label={t('tooltips.close')} className="text-ink-500 hover:text-navy-900">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="text-center py-3 bg-ink-50 rounded-xl">
                <div className="text-xs text-ink-500 uppercase">{t('common.amount')}</div>
                <div className="text-2xl font-bold text-navy-900 mt-0.5">
                  {receiptPayment.amount_minor != null
                    ? <AmountDisplay amountMinor={receiptPayment.amount_minor} currency={receiptPayment.currency || 'ETB'} />
                    : `${parseFloat(receiptPayment.amount || 0).toFixed(2)} ${receiptPayment.currency || 'ETB'}`}
                </div>
                <div className="mt-2"><StatusChip status={receiptPayment.status} /></div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-ink-500">{t('common.reference')}</span><span className="font-mono font-semibold text-navy-900">{receiptPayment.payment_reference || receiptPayment._id}</span></div>
                <div className="flex justify-between"><span className="text-ink-500">{t('payments.gateway_method')}</span><span className="uppercase font-semibold">{receiptPayment.gateway || receiptPayment.method || '—'}</span></div>
                <div className="flex justify-between"><span className="text-ink-500">{t('common.date')}</span><span>{fmtDate(receiptPayment.paid_at || receiptPayment.created_at)}</span></div>
                {receiptPayment.invoice_id && (
                  <div className="flex justify-between">
                    <span className="text-ink-500">{t('payments.invoice')}</span>
                    <a href={`/app/invoices/${receiptPayment.invoice_id}`} className="text-brand-700 hover:underline font-mono">
                      {t('payments.view_invoice')}
                    </a>
                  </div>
                )}
              </div>
              <div className="pt-3 border-t border-ink-100 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => window.print()}><Printer size={14} className="mr-1.5" /> {t('common.print')}</Button>
                <Button onClick={() => setReceiptPayment(null)}>{t('common.done')}</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Request Refund Modal (FR-40) */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 backdrop-blur-sm p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setRefundTarget(null); }}
        >
          <form onSubmit={submitRefund} className="bg-white rounded-2xl border border-ink-200 shadow-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-ink-200 flex items-center justify-between">
              <div className="font-semibold text-navy-900">{t('payments.request_refund')}</div>
              <button type="button" onClick={() => setRefundTarget(null)} aria-label={t('tooltips.close')} className="text-ink-500 hover:text-navy-900">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-xs text-ink-500">
                {t('payments.payment_ref')}: <span className="font-mono text-navy-900">{refundTarget.payment_reference || refundTarget._id}</span>
              </div>
              <div>
                <label className="label">{t('payments.refund_amount_etb')}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input w-full"
                  value={refundAmountEtb}
                  onChange={(e) => setRefundAmountEtb(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">{t('common.reason')}</label>
                <textarea
                  rows={3}
                  className="input w-full"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder={t('payments.refund_reason_placeholder')}
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-ink-100">
                <Button type="button" variant="ghost" onClick={() => setRefundTarget(null)}>{t('common.cancel')}</Button>
                <Button type="submit" disabled={reqRefund.isPending}>
                  {reqRefund.isPending ? t('payments.submitting') : t('payments.submit_request')}
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
