import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Check, X, Clock, CheckCircle2, DollarSign, Inbox, FileText,
  Play, Send, UploadCloud, Star, Eye, Calendar, AlertTriangle, Ban, Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../api/client';
import {
  useMyServiceRequests, useUpdateRequestStatus, useDeliverService,
} from '../../../hooks/queries/useServiceOfferingsQuery';
import { DataTable } from '../../../shared/components/table/DataTable';
import { Button } from '../../../shared/components/ui/Button';
import { Badge } from '../../../shared/components/ui/Badge';
import { Modal } from '../../../shared/components/ui/Modal';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';

/* ---------- status badge renderer ---------- */
function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  if (s === 'requested' || s === 'pending')
    return <Badge tone="warning" className="bg-amber-50 text-amber-700 border-amber-200"><Clock size={12} className="mr-1"/> Pending</Badge>;
  if (s === 'accepted')
    return <Badge tone="info" className="bg-blue-50 text-blue-700 border-blue-200"><CheckCircle2 size={12} className="mr-1"/> Accepted</Badge>;
  if (s === 'in_progress')
    return <Badge tone="primary" className="bg-indigo-50 text-indigo-700 border-indigo-200"><Play size={12} className="mr-1"/> In Progress</Badge>;
  if (s === 'delivered')
    return <Badge tone="success" className="bg-emerald-50 text-emerald-700 border-emerald-200"><Send size={12} className="mr-1"/> Delivered</Badge>;
  if (s === 'completed')
    return <Badge tone="default" className="bg-slate-100 text-slate-700 border-slate-200"><Star size={12} className="mr-1"/> Completed</Badge>;
  return <Badge tone="danger" className="bg-rose-50 text-rose-700 border-rose-200"><X size={12} className="mr-1"/> Declined</Badge>;
}

/* ---------- payment badge renderer ---------- */
function PaymentBadge({ status }) {
  const p = String(status || 'unpaid').toLowerCase();
  if (p === 'paid')
    return <Badge tone="success" className="bg-emerald-50 text-emerald-700 border-emerald-200"><DollarSign size={12} className="mr-1"/> Paid</Badge>;
  if (p === 'pending' || p === 'order_created' || p === 'payment_initiated')
    return <Badge tone="warning" className="bg-amber-50 text-amber-700 border-amber-200"><Clock size={12} className="mr-1"/> Pending</Badge>;
  if (p === 'failed')
    return <Badge tone="danger" className="bg-rose-50 text-rose-700 border-rose-200"><X size={12} className="mr-1"/> Failed</Badge>;
  return <Badge tone="default" className="bg-slate-100 text-slate-500 border-slate-200"><Ban size={12} className="mr-1"/> Unpaid</Badge>;
}

export default function ManageServiceRequestsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading } = useMyServiceRequests();
  const updateStatus = useUpdateRequestStatus();
  const deliverService = useDeliverService();

  const [decliningId, setDecliningId] = useState(null);
  const [declineReason, setDeclineReason] = useState('');
  const [deliveringId, setDeliveringId] = useState(null);
  const [deliverFile, setDeliverFile] = useState(null);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [isViewLoading, setIsViewLoading] = useState(false);

  /* ---------- normalize rows ---------- */
  const requests = (data?.items || []).map((r) => {
    const dueDate = r.due_date ? new Date(r.due_date) : null;
    const createdAt = r.created_at ? new Date(r.created_at) : new Date();
    const isOverdue =
      dueDate &&
      ['accepted', 'in_progress'].includes(r.status) &&
      new Date() > dueDate;
    const rawStatus = String(r.status || '').toLowerCase();

    const statusGroup =
      rawStatus === 'pending' ? 'requested' :
      rawStatus === 'cancelled' ? 'rejected' :
      rawStatus;

    return {
      ...r,
      offering_title: r.offering_title || 'Legal Service Request',
      customer_name: r.customer_name || 'Client',
      requirements: r.requirements || r.message || 'No details provided',
      created_at: r.created_at || new Date().toISOString(),
      createdAtDate: createdAt,
      price_minor: r.price_minor || r.offering?.price_minor || 0,
      currency: r.currency || 'ETB',
      payment_status: r.payment_status || 'unpaid',
      escrow_status: r.escrow_status || (r.payment_status === 'paid' ? 'funding_error' : 'unfunded'),
      isOverdue,
      dueDate,
      status_group: statusGroup,
    };
  });

  /* ---------- KPI ---------- */
  const total = requests.length;
  const pending = requests.filter((r) => r.status_group === 'requested').length;
  const accepted = requests.filter((r) => r.status_group === 'accepted').length;
  const inProgress = requests.filter((r) => r.status_group === 'in_progress').length;
  const delivered = requests.filter((r) => r.status_group === 'delivered').length;
  const completed = requests.filter((r) => r.status_group === 'completed').length;
  const declined = requests.filter((r) => r.status_group === 'rejected').length;
  const revenue = requests
    .filter((r) => r.status_group !== 'rejected')
    .reduce((sum, r) => sum + (r.price_minor || 0), 0);

  /* ---------- handlers ---------- */
  const handleUpdate = (id, status, extraData = {}) => {
    updateStatus.mutate({ id, status, ...extraData }, {
      onSuccess: () => { toast.success(`Request marked as ${status}`); setDecliningId(null); setDeclineReason(''); },
      onError: (err) => toast.error(err?.response?.data?.error?.message || 'Failed to update'),
    });
  };

  const handleDeliver = (e) => {
    e.preventDefault();
    if (!deliverFile) return toast.error('Please attach a deliverable file.');
    const formData = new FormData();
    formData.append('file', deliverFile);
    deliverService.mutate({ id: deliveringId, formData }, {
      onSuccess: () => { toast.success('Service delivered successfully!'); setDeliveringId(null); setDeliverFile(null); },
      onError: (err) => toast.error(err?.response?.data?.error?.message || 'Upload failed'),
    });
  };

  const handleViewDeliverable = async (row) => {
    setViewingDoc(row);
    setIsViewLoading(true);
    try {
      const res = await api.get(`/service-offerings/requests/${row._id}/file?download=false`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      setPdfUrl(url);
    } catch {
      toast.error('Failed to load document');
      setViewingDoc(null);
    } finally {
      setIsViewLoading(false);
    }
  };

  const handleDisputeEscrow = async (row) => {
    const reason = window.prompt('Describe the escrow issue (at least 10 characters). Funds will remain frozen while an administrator reviews it:');
    if (!reason || reason.trim().length < 10) return;
    const evidenceInput = window.prompt('Optional evidence links, separated by commas (HTTPS only):') || '';
    const evidence_urls = evidenceInput.split(',').map((item) => item.trim()).filter(Boolean);
    try {
      await api.post(`/payments/escrow/${row._id}/dispute`, { reason: reason.trim(), evidence_urls });
      toast.success('Dispute opened. Escrow is frozen pending review.');
      qc.invalidateQueries(['service-requests']);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Could not open the dispute.');
    }
  };

  const closeViewer = () => {
    setViewingDoc(null);
    if (pdfUrl) { URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }
  };

  /* ---------- columns ---------- */
  const columns = [
    {
      key: 'offering_title',
      label: 'Service',
      sortable: true,
      alwaysVisible: true,
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 flex items-center gap-2">
            <FileText size={16} className="text-emerald-600" />
            {row.offering_title}
          </div>
          <div className="text-xs text-slate-500 line-clamp-1 mt-0.5" title={row.requirements}>
            {row.requirements}
          </div>
        </div>
      ),
    },
    {
      key: 'customer_name',
      label: 'Client',
      sortable: true,
      render: (row) => <span className="font-medium text-slate-700">{row.customer_name}</span>,
    },
    {
      key: 'price_minor',
      label: 'Amount',
      sortable: true,
      render: (row) => (
        <span className="font-bold text-slate-700">
          {row.price_minor
            ? <AmountDisplay amountMinor={row.price_minor} currency={row.currency} />
            : 'Free'}
        </span>
      ),
    },
    {
      key: 'payment_status',
      label: 'Payment',
      sortable: true,
      render: (row) => <PaymentBadge status={row.payment_status} />,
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
      label: 'Due Date',
      sortable: true,
      render: (row) => {
        if (!row.dueDate) return <span className="text-slate-400">—</span>;
        return (
          <div className={`flex items-center gap-1.5 text-sm font-medium ${row.isOverdue ? 'text-rose-600' : 'text-slate-700'}`}>
            <Calendar size={14} />
            {row.dueDate.toLocaleDateString()}
            {row.isOverdue && (
              <span className="ml-2 bg-rose-100 text-rose-700 text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                <AlertTriangle size={10} /> Overdue
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'status_group',
      label: 'Status',
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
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
  ];

  /* ---------- filters ---------- */
  const filters = [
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
        { value: 'rejected', label: 'Declined / Cancelled' },
      ],
    },
    {
      key: 'payment_status',
      defaultValue: 'all',
      options: [
        { value: 'all', label: 'All Payments' },
        { value: 'paid', label: 'Paid' },
        { value: 'pending', label: 'Pending' },
        { value: 'order_created', label: 'Order Created' },
        { value: 'payment_initiated', label: 'Initiated' },
        { value: 'unpaid', label: 'Unpaid' },
        { value: 'failed', label: 'Failed' },
      ],
    },
  ];

  /* ---------- row actions ---------- */
  const escrowDisputeButton = (row) => row.payment_status === 'paid' && ['held', 'awaiting_review'].includes(row.escrow_status) ? (
    <Button variant="ghost" onClick={() => handleDisputeEscrow(row)} className="h-8 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200"><AlertTriangle size={14} className="mr-1"/> Raise Dispute</Button>
  ) : null;

  const renderActions = (row) => {
    if (row.status_group === 'requested') {
      return (
        <div className="flex gap-2 justify-end">
          <Button
            onClick={() => navigate(`/app/ai/intake/${row._id}`)}
            className="h-8 bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 shadow-sm"
            title="Screen this request with AI"
          >
            <Sparkles size={14} className="mr-1"/> AI Screen
          </Button>
          <Button onClick={() => handleUpdate(row._id, 'accepted')} className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm">
            <Check size={14} className="mr-1"/> Accept
          </Button>
          <Button variant="ghost" onClick={() => setDecliningId(row._id)} className="h-8 text-rose-600 border-rose-200 bg-rose-50 hover:bg-rose-100">
            <X size={14} className="mr-1"/> Reject
          </Button>
          {escrowDisputeButton(row)}
        </div>
      );
    }
    if (row.status_group === 'accepted')
      return (
        <div className="flex gap-2 justify-end">
          <Button
            onClick={() => navigate(`/app/ai/intake/${row._id}`)}
            variant="ghost"
            className="h-8 text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200"
          >
            <Sparkles size={14} className="mr-1"/> Screen
          </Button>
          <Button onClick={() => handleUpdate(row._id, 'in_progress')} className="h-8 bg-blue-600 hover:bg-blue-700 text-white shadow-sm">
            <Play size={14} className="mr-1"/> Start Work
          </Button>
          {escrowDisputeButton(row)}
        </div>
      );
    if (row.status_group === 'in_progress')
      return <div className="flex gap-2 justify-end"><Button onClick={() => setDeliveringId(row._id)} className="h-8 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"><Send size={14} className="mr-1"/> Deliver</Button>{escrowDisputeButton(row)}</div>;
    if (row.status_group === 'delivered')
      return (
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" onClick={() => handleViewDeliverable(row)} className="h-8 text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200"><Eye size={14} className="mr-1"/> View Deliverable</Button>
          {escrowDisputeButton(row)}
        </div>
      );
    if (row.status_group === 'completed')
      return <div className="flex items-center justify-end text-amber-500 font-bold text-sm">{row.rating || 5} <Star size={14} className="fill-amber-500 ml-1" /></div>;
    return null;
  };

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Client Requests</h1>
          <p className="text-sm text-slate-500">Manage incoming service requests from your clients.</p>
        </div>
        <Link to="/app/service-offerings">
          <Button variant="ghost" className="border border-slate-200 bg-white shadow-sm hover:bg-slate-50">Back to Offerings</Button>
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-1.5 text-slate-500 mb-1"><Inbox size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Total</span></div>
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
          <div className="flex items-center gap-1.5 text-indigo-600 mb-1"><DollarSign size={14} /> <span className="text-[10px] font-bold uppercase tracking-widest">Revenue</span></div>
          <div className="text-lg font-extrabold text-indigo-950 truncate"><AmountDisplay amountMinor={revenue} currency="ETB" /></div>
        </div>
      </div>

      <DataTable
        data={requests}
        columns={columns}
        searchKeys={['offering_title', 'customer_name', 'requirements', 'payment_status']}
        searchPlaceholder="Search by service, client, or payment status..."
        filters={filters}
        isLoading={isLoading}
        emptyState={{
          title: 'No requests found',
          description: 'Try adjusting your filters or search.',
        }}
        pageSizeOptions={[10, 25, 50]}
        defaultPageSize={10}
        defaultSort={{ key: 'created_at', dir: 'desc' }}
        renderActions={renderActions}
        rowKey={(r) => r._id}
      />

      {/* Modals */}
      <Modal open={!!decliningId} onClose={() => setDecliningId(null)} title="Decline Request">
        <p className="text-sm text-slate-600 mb-3">Please provide a brief reason for declining this request. This will be shown to the client.</p>
        <textarea
          className="w-full border p-3 rounded-xl min-h-[100px] text-sm focus:ring-2 focus:ring-brand-500 outline-none"
          placeholder="e.g., I currently don't have the capacity for this case..."
          value={declineReason}
          onChange={(e) => setDeclineReason(e.target.value)}
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="ghost" onClick={() => setDecliningId(null)}>Cancel</Button>
          <Button onClick={() => handleUpdate(decliningId, 'rejected', { reason: declineReason })} className="bg-rose-600 hover:bg-rose-700 text-white">Confirm Decline</Button>
        </div>
      </Modal>

      <Modal open={!!deliveringId} onClose={() => setDeliveringId(null)} title="Deliver Service">
        <form onSubmit={handleDeliver} className="space-y-4">
          <p className="text-sm text-slate-600 mb-3">Upload the final deliverable file for the client to download.</p>
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center relative hover:bg-slate-50 transition-colors">
            <UploadCloud size={32} className="text-slate-400 mx-auto mb-2" />
            <div className="text-sm font-medium text-slate-700">{deliverFile ? deliverFile.name : 'Click to attach (PDF, DOCX, ZIP)'}</div>
            <input type="file" onChange={(e) => setDeliverFile(e.target.files[0])} className="absolute inset-0 opacity-0 cursor-pointer" required />
          </div>
          <Button type="submit" disabled={deliverService.isPending} className="w-full bg-brand-500 hover:bg-brand-600 text-white">
            {deliverService.isPending ? 'Uploading...' : 'Upload & Mark Delivered'}
          </Button>
        </form>
      </Modal>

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
