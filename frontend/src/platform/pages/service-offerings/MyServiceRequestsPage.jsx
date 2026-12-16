import { useState, useMemo, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList, Clock, CheckCircle2, XCircle, Download, Star,
  Search, DollarSign, FileText, Send, Play, Eye, AlertTriangle, Calendar, Ban, CreditCard,
  Shield, ShieldCheck, RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../api/client';
import { useMyServiceRequests, useUpdateRequestStatus } from '../../../hooks/queries/useServiceOfferingsQuery';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { DataTable } from '../../../shared/components/table/DataTable';
import { Modal } from '../../../shared/components/ui/Modal';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { RateActionButton } from '../../../shared/components/ui/RateActionButton';

/* ---------- status badge ---------- */
function ServiceStatusBadge({ status }) {
  const { t } = useTranslation();
  const s = String(status || '').toLowerCase();
  if (s === 'requested' || s === 'pending')
    return <Badge tone="warning" className="bg-amber-50 text-amber-700 border-amber-200"><Clock size={12} className="mr-1"/> {t('serviceRequests.status.requested')}</Badge>;
  if (s === 'accepted')
    return <Badge tone="info" className="bg-blue-50 text-blue-700 border-blue-200"><CheckCircle2 size={12} className="mr-1"/> {t('serviceRequests.status.accepted')}</Badge>;
  if (s === 'in_progress')
    return <Badge tone="primary" className="bg-indigo-50 text-indigo-700 border-indigo-200"><Play size={12} className="mr-1"/> {t('serviceRequests.status.in_progress')}</Badge>;
  if (s === 'delivered')
    return <Badge tone="success" className="bg-emerald-50 text-emerald-700 border-emerald-200"><Send size={12} className="mr-1"/> {t('serviceRequests.status.delivered')}</Badge>;
  if (s === 'completed')
    return <Badge tone="default" className="bg-slate-100 text-slate-700 border-slate-200"><CheckCircle2 size={12} className="mr-1"/> {t('serviceRequests.status.completed')}</Badge>;
  if (s === 'cancelled' || s === 'rejected')
    return <Badge tone="danger" className="bg-rose-50 text-rose-700 border-rose-200"><XCircle size={12} className="mr-1"/> {t('serviceRequests.status.declined')}</Badge>;
  return <Badge tone="default">{status}</Badge>;
}

/* ---------- payment badge ---------- */
function PaymentStatusBadge({ paymentStatus }) {
  const { t } = useTranslation();
  const p = String(paymentStatus || 'unpaid').toLowerCase();
  if (p === 'paid')
    return <Badge tone="success" className="bg-emerald-50 text-emerald-700 border-emerald-200"><CreditCard size={12} className="mr-1"/> {t('serviceRequests.payment.paid')}</Badge>;
  if (p === 'pending' || p === 'order_created' || p === 'payment_initiated')
    return <Badge tone="warning" className="bg-amber-50 text-amber-700 border-amber-200"><Clock size={12} className="mr-1"/> {t('serviceRequests.payment.pending')}</Badge>;
  if (p === 'failed')
    return <Badge tone="danger" className="bg-rose-50 text-rose-700 border-rose-200"><XCircle size={12} className="mr-1"/> {t('serviceRequests.payment.failed')}</Badge>;
  return <Badge tone="danger" className="bg-rose-50 text-rose-700 border-rose-200"><CreditCard size={12} className="mr-1"/> {t('serviceRequests.payment.unpaid')}</Badge>;
}

/* ---------- escrow protection badge ---------- */
function EscrowStatusBadge({ escrowStatus, paymentStatus }) {
  const { t } = useTranslation();
  const e = String(escrowStatus || 'unfunded').toLowerCase();
  const p = String(paymentStatus || '').toLowerCase();
  if (e === 'released') {
    return <Badge tone="success" className="bg-emerald-50 text-emerald-800 border-emerald-200"><ShieldCheck size={12} className="mr-1"/> {t('serviceRequests.escrow.released')}</Badge>;
  }
  if (e === 'disputed') return <Badge tone="danger" className="bg-rose-50 text-rose-800 border-rose-200"><AlertTriangle size={12} className="mr-1"/> {t('serviceRequests.escrow.disputed')}</Badge>;
  if (e === 'refunded') return <Badge tone="default">{t('serviceRequests.escrow.refunded')}</Badge>;
  if (e === 'partially_released') return <Badge tone="info">{t('serviceRequests.escrow.partially_released')}</Badge>;
  if (e === 'awaiting_review') return <Badge tone="warning" className="bg-amber-50 text-amber-800 border-amber-200"><Clock size={12} className="mr-1"/> {t('serviceRequests.escrow.awaiting_review')}</Badge>;
  if (['funding_pending', 'funding_error', 'release_processing', 'arbitration_processing'].includes(e))
    return <Badge tone="warning" className="bg-amber-50 text-amber-800 border-amber-200"><Clock size={12} className="mr-1"/> {t('serviceRequests.escrow.reconciliation_required')}</Badge>;
  if (e === 'held' || e === 'in_escrow') {
    return <Badge tone="info" className="bg-blue-50 text-blue-800 border-blue-200"><Shield size={12} className="mr-1"/> {t('serviceRequests.escrow.in_escrow')}</Badge>;
  }
  if (p === 'paid') return <Badge tone="warning">{t('serviceRequests.escrow.payment_review')}</Badge>;
  return <Badge tone="default" className="text-slate-400">{t('serviceRequests.escrow.unfunded')}</Badge>;
}

export default function MyServiceRequestsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isLoading } = useMyServiceRequests();
  const updateStatus = useUpdateRequestStatus();

  const [viewingDoc, setViewingDoc] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [isViewLoading, setIsViewLoading] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [releasingId, setReleasingId] = useState(null);

  /* ---------- Auto-reconcile when returning from AddisPay redirect ---------- */
  useEffect(() => {
    const txRef = searchParams.get('tx_ref') || searchParams.get('order_id') || searchParams.get('uuid');
    if (txRef) {
      api.get(`/payments/verify/${txRef}`)
        .then((res) => {
          if (res?.data?.data?.paid) {
            const escrowStatus = res?.data?.data?.escrow_status;
            if (escrowStatus === 'held') toast.success(t('serviceRequests.payment_verified_held'));
            else toast(t('serviceRequests.payment_verification_pending'), { icon: '⏳' });
            qc.invalidateQueries(['service-requests']);
            qc.invalidateQueries(['invoices']);
          }
        })
        .catch(() => {})
        .finally(() => {
          const next = new URLSearchParams(searchParams);
          next.delete('tx_ref');
          next.delete('order_id');
          next.delete('uuid');
          setSearchParams(next, { replace: true });
        });
    }
  }, [searchParams, qc, setSearchParams, t]);

  /* ---------- Verify payment manual trigger ---------- */
  const handleVerifyPayment = useCallback(async (row) => {
    const ref = row.payment_reference || row.reference || row._id;
    setVerifyingId(row._id);
    try {
      const res = await api.get(`/payments/verify/${ref}`);
      const info = res?.data?.data;
      if (info?.paid || info?.status === 'success') {
        if (info?.escrow_status === 'held') toast.success(t('serviceRequests.payment_verified_held'));
        else toast(t('serviceRequests.payment_verification_pending'), { icon: '⏳' });
        qc.invalidateQueries(['service-requests']);
        qc.invalidateQueries(['invoices']);
      } else {
        toast(t('serviceRequests.payment_still_pending'), { icon: '⏳' });
      }
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('serviceRequests.verification_failed'));
    } finally {
      setVerifyingId(null);
    }
  }, [qc, t]);

  /* ---------- Release escrow trigger ---------- */
  const handleReleaseEscrow = useCallback(async (row) => {
    if (!window.confirm(t('serviceRequests.release_confirm'))) return;
    setReleasingId(row._id);
    try {
      await api.post(`/payments/escrow/${row._id}/release`, { confirm: true });
      toast.success(t('serviceRequests.release_success'));
      qc.invalidateQueries(['service-requests']);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('serviceRequests.release_failed'));
    } finally {
      setReleasingId(null);
    }
  }, [qc, t]);

  const handleDisputeEscrow = useCallback(async (row) => {
    const reason = window.prompt(t('serviceRequests.dispute_reason_prompt'));
    if (!reason || reason.trim().length < 10) return;
    const evidenceInput = window.prompt(t('serviceRequests.dispute_evidence_prompt')) || '';
    const evidence_urls = evidenceInput.split(',').map((item) => item.trim()).filter(Boolean);
    try {
      await api.post(`/payments/escrow/${row._id}/dispute`, { reason: reason.trim(), evidence_urls });
      toast.success(t('serviceRequests.dispute_opened'));
      qc.invalidateQueries(['service-requests']);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || t('serviceRequests.dispute_failed'));
    }
  }, [qc, t]);

  /* ---------- normalize rows ---------- */
  const items = useMemo(() => (data?.items ?? []).map((r) => {
    const dueDate = r.due_date ? new Date(r.due_date) : null;
    const createdAt = r.created_at ? new Date(r.created_at) : new Date();
    const updatedAt = r.updated_at ? new Date(r.updated_at) : createdAt;
    const isOverdue = dueDate && ['accepted', 'in_progress'].includes(r.status) && new Date() > dueDate;
    const rawStatus = String(r.status || '').toLowerCase();
    const statusGroup = rawStatus === 'pending' ? 'requested' : rawStatus === 'rejected' ? 'cancelled' : rawStatus;

    return {
      ...r,
      dueDate,
      isOverdue,
      createdAtDate: createdAt,
      updatedAtDate: updatedAt,
      offering_title: r.offering_title || 'Legal Service Request',
      customer_name: r.customer_name || r.lawyer_name || 'Lawyer',
      requirements: r.requirements || r.message || 'No details provided',
      status_group: statusGroup,
      payment_status: r.payment_status || 'unpaid',
      escrow_status: r.escrow_status || (r.payment_status === 'paid' ? 'funding_error' : 'unfunded'),
      reference: r.payment_reference || (r._id ? String(r._id).slice(-8).toUpperCase() : '—'),
    };
  }), [data]);

  /* ---------- KPI counts ---------- */
  const total = items.length;
  const pending = items.filter((r) => r.status_group === 'requested').length;
  const accepted = items.filter((r) => r.status_group === 'accepted').length;
  const inProgress = items.filter((r) => r.status_group === 'in_progress').length;
  const delivered = items.filter((r) => r.status_group === 'delivered').length;
  const completed = items.filter((r) => r.status_group === 'completed').length;
  const declined = items.filter((r) => r.status_group === 'cancelled').length;
  const totalSpent = items
    .filter((r) => r.payment_status === 'paid')
    .reduce((sum, r) => sum + (r.price_minor || 0), 0);

  /* ---------- handlers ---------- */
  const handleView = useCallback(async (row) => {
    setViewingDoc(row);
    setIsViewLoading(true);
    try {
      const res = await api.get(`/service-offerings/requests/${row._id}/file?download=false`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      setPdfUrl(url);
    } catch {
      toast.error(t('serviceRequests.document_load_failed'));
      setViewingDoc(null);
    } finally {
      setIsViewLoading(false);
    }
  }, [t]);

  const closeViewer = () => {
    setViewingDoc(null);
    if (pdfUrl) { URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }
  };

  const handleDownload = useCallback(async (row) => {
    try {
      toast.loading(t('serviceRequests.downloading'), { id: 'dl' });
      const res = await api.get(`/service-offerings/requests/${row._id}/file?download=true`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Deliverable_${row.offering_title}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(t('serviceRequests.downloaded'), { id: 'dl' });
    } catch {
      toast.error(t('serviceRequests.download_failed'), { id: 'dl' });
    }
  }, [t]);

  const handleCancelOverdue = useCallback((id) => {
    if (!window.confirm(t('serviceRequests.cancel_overdue_confirm'))) return;
    updateStatus.mutate({ id, status: 'cancelled' }, {
      onSuccess: () => toast.success(t('serviceRequests.cancelled_overdue')),
      onError: (err) => toast.error(err?.response?.data?.error?.message || t('serviceRequests.cancel_failed')),
    });
  }, [updateStatus, t]);

  /* ---------- column configuration ---------- */
  const columns = useMemo(() => [
    {
      key: 'offering_title',
      label: 'Service Requested',
      sortable: true,
      alwaysVisible: true,
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 flex items-center gap-2">
            <FileText size={16} className="text-blue-600" />
            {row.offering_title}
          </div>
          <div className="text-xs text-slate-500 line-clamp-1 mt-0.5" title={row.requirements}>
            {row.requirements}
          </div>
        </div>
      ),
    },
    {
      key: 'reference',
      label: 'Reference',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 bg-slate-100 px-2 py-1 rounded-md">
          {row.reference}
        </span>
      ),
    },
    {
      key: 'price_minor',
      label: 'Amount',
      sortable: true,
      render: (row) => (
        <span className="font-bold text-slate-700">
          {row.price_minor ? <AmountDisplay amountMinor={row.price_minor} currency="ETB" /> : 'Free'}
        </span>
      ),
    },
    {
      key: 'payment_status',
      label: 'Payment',
      sortable: true,
      render: (row) => <PaymentStatusBadge paymentStatus={row.payment_status} />,
    },
    {
      key: 'escrow_status',
      label: 'Escrow Protection',
      sortable: true,
      render: (row) => <EscrowStatusBadge escrowStatus={row.escrow_status} paymentStatus={row.payment_status} />,
    },
    {
      key: 'status_group',
      label: 'Service Status',
      sortable: true,
      render: (row) => <ServiceStatusBadge status={row.status} />,
    },
    {
      key: 'created_at',
      label: 'Created',
      sortable: true,
      render: (row) => {
        const d = row.createdAtDate;
        const days = Math.floor((Date.now() - d.getTime()) / 86400000);
        const rel = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days > 0 ? `${days}d ago` : 'Just now';
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-slate-700 font-medium">{d.toLocaleDateString()}</span>
            <span className="text-[10px] text-slate-400">{rel}</span>
          </div>
        );
      },
    },
    {
      key: 'due_date',
      label: 'Expected Delivery',
      sortable: true,
      render: (row) => {
        if (!row.dueDate) return <span className="text-slate-400">—</span>;
        return (
          <div className={`flex flex-col gap-1 ${row.isOverdue ? 'text-rose-600' : 'text-slate-700'}`}>
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <Calendar size={14} />
              {row.dueDate.toLocaleDateString()}
            </div>
            {row.isOverdue && (
              <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md w-fit flex items-center gap-1">
                <AlertTriangle size={10} /> Overdue
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'updated_at',
      label: 'Last Updated',
      sortable: true,
      render: (row) => {
        const d = row.updatedAtDate;
        const hours = Math.floor((Date.now() - d.getTime()) / 3600000);
        const rel = hours < 1 ? 'Just now' : hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-600 font-medium">{d.toLocaleDateString()}</span>
            <span className="text-[10px] text-slate-400">{rel}</span>
          </div>
        );
      },
    },
    {
      key: 'rating',
      label: 'Rating',
      sortable: true,
      render: (row) => {
        if (row.status_group !== 'completed') return <span className="text-slate-300">—</span>;
        return (
          <div className="flex items-center gap-1 text-amber-500 font-bold text-sm">
            {row.rating || 5}
            <Star size={14} className="fill-amber-500" />
          </div>
        );
      },
    },
  ], []);

  /* ---------- filter configuration ---------- */
  const filters = useMemo(() => [
    {
      key: 'status_group',
      defaultValue: 'all',
      options: [
        { value: 'all', label: 'All Statuses' },
        { value: 'requested', label: 'Pending' },
        { value: 'accepted', label: 'Accepted' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'delivered', label: 'Delivered' },
        { value: 'completed', label: 'Completed' },
        { value: 'cancelled', label: 'Cancelled / Declined' },
      ],
    },
    {
      key: 'payment_status',
      defaultValue: 'all',
      options: [
        { value: 'all', label: 'All Payments' },
        { value: 'paid', label: 'Paid' },
        { value: 'pending', label: 'Pending' },
        { value: 'unpaid', label: 'Unpaid' },
        { value: 'failed', label: 'Failed' },
      ],
    },
  ], []);

  /* ---------- row action renderer ---------- */
  const renderActions = useCallback((row) => (
    <div className="flex justify-end gap-2 items-center">
      {/* Verify pending payment */}
      {row.payment_status !== 'paid' && (
        <Button
          variant="ghost"
          onClick={() => handleVerifyPayment(row)}
          disabled={verifyingId === row._id}
          className="h-8 text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-semibold shadow-2xs"
          title={t('serviceRequests.verify_help')}
        >
          <RefreshCw size={13} className={verifyingId === row._id ? "animate-spin mr-1" : "mr-1"} />
          {verifyingId === row._id ? t('serviceRequests.checking') : t('serviceRequests.verify_payment')}
        </Button>
      )}

      {/* Release Escrow to Advocate upon delivery */}
      {row.status === 'delivered' && row.payment_status === 'paid' && ['held', 'awaiting_review'].includes(row.escrow_status) && (
        <Button
          onClick={() => handleReleaseEscrow(row)}
          disabled={releasingId === row._id}
          title={t('serviceRequests.release_help')}
          className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center"
        >
          <ShieldCheck size={14} className="mr-1" />
          {releasingId === row._id ? t('serviceRequests.releasing') : t('serviceRequests.release_escrow')}
        </Button>
      )}

      {row.payment_status === 'paid' && ['held', 'awaiting_review'].includes(row.escrow_status) && (
        <Button variant="ghost" onClick={() => handleDisputeEscrow(row)} title={t('serviceRequests.dispute_help')} className="h-8 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs">
          <AlertTriangle size={13} className="mr-1" /> {t('serviceRequests.raise_dispute')}
        </Button>
      )}

      {row.status === 'delivered' && row.inspection_deadline && row.escrow_status === 'awaiting_review' && (
        <span className="text-[11px] text-slate-500">Review by {new Date(row.inspection_deadline).toLocaleDateString()}</span>
      )}

      {row.deliverable_url && (
        <>
          <Button variant="ghost" onClick={() => handleView(row)} className="h-8 text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200">
            <Eye size={14} className="mr-1" /> View
          </Button>
          <Button variant="ghost" onClick={() => handleDownload(row)} className="h-8 text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200">
            <Download size={14} className="mr-1" /> Download
          </Button>
        </>
      )}

      {row.isOverdue && (
        <Button onClick={() => handleCancelOverdue(row._id)} className="h-8 bg-rose-600 hover:bg-rose-700 text-white shadow-sm">
          <XCircle size={14} className="mr-1" /> Cancel
        </Button>
      )}

      {row.status === 'delivered' && (
        <RateActionButton interactionType="service" interactionId={row._id} />
      )}

      {row.status === 'completed' && row.rating && (
        <div className="flex items-center text-amber-500 font-bold text-sm bg-amber-50 px-2 py-1 rounded-md">
          {row.rating} <Star size={14} className="fill-amber-500 ml-1" />
        </div>
      )}
    </div>
  ), [handleView, handleDownload, handleCancelOverdue, handleVerifyPayment, handleReleaseEscrow, handleDisputeEscrow, verifyingId, releasingId, t]);

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-2">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center shadow-inner">
            <ClipboardList size={24} className="text-blue-700" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">My Service Requests</h1>
            <p className="text-sm text-slate-500 font-medium">Track progress, download deliverables, and leave reviews.</p>
          </div>
        </div>
        <Link to="/app/service-offerings">
          <Button variant="ghost" className="border border-slate-200 bg-white shadow-sm hover:bg-slate-50">
            <Search size={16} className="mr-1" /> Browse Directory
          </Button>
        </Link>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-slate-500 mb-1"><ClipboardList size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Total</span></div>
          <div className="text-2xl font-extrabold text-slate-900">{total}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-amber-500 mb-1"><Clock size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Pending</span></div>
          <div className="text-2xl font-extrabold text-slate-900">{pending}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-blue-500 mb-1"><CheckCircle2 size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Accepted</span></div>
          <div className="text-2xl font-extrabold text-slate-900">{accepted}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-indigo-500 mb-1"><Play size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Active</span></div>
          <div className="text-2xl font-extrabold text-slate-900">{inProgress}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-emerald-500 mb-1"><Send size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Delivered</span></div>
          <div className="text-2xl font-extrabold text-slate-900">{delivered}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-purple-500 mb-1"><Star size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Completed</span></div>
          <div className="text-2xl font-extrabold text-slate-900">{completed}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-rose-500 mb-1"><Ban size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Declined</span></div>
          <div className="text-2xl font-extrabold text-slate-900">{declined}</div>
        </div>
        <div className="bg-gradient-to-br from-indigo-50 to-white p-4 rounded-2xl border border-indigo-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow col-span-2 md:col-span-1">
          <div className="flex items-center gap-1.5 text-indigo-600 mb-1"><DollarSign size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Spent</span></div>
          <div className="text-lg font-extrabold text-indigo-950 truncate"><AmountDisplay amountMinor={totalSpent} currency="ETB" /></div>
        </div>
      </div>

      <DataTable
        data={items}
        columns={columns}
        searchKeys={['offering_title', 'requirements', 'status_group', 'payment_status', 'reference']}
        searchPlaceholder="Search by service, reference, or status..."
        filters={filters}
        isLoading={isLoading}
        emptyState={{
          title: 'No requests found',
          description: 'Browse the directory to request your first service.',
        }}
        pageSizeOptions={[10, 25, 50]}
        defaultPageSize={10}
        defaultSort={{ key: 'created_at', dir: 'desc' }}
        renderActions={renderActions}
        rowKey={(r) => r._id}
      />

      <Modal open={!!viewingDoc} onClose={closeViewer} title={viewingDoc?.offering_title || 'Deliverable'} size="xl">
        <div className="w-full h-[75vh] bg-slate-100 rounded-lg overflow-hidden flex flex-col relative">
          {isViewLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-sm z-10">
              <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {pdfUrl
            ? <iframe src={pdfUrl} title="Deliverable" className="w-full h-full border-0" />
            : <div className="flex-1 flex items-center justify-center text-slate-500">Failed to load preview.</div>}
        </div>
      </Modal>
    </div>
  );
}
