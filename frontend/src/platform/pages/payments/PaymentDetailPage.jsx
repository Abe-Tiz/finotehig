import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, CheckCircle2, Clock3, Printer, RefreshCw } from 'lucide-react';
import { api } from '../../../api/client';
import { unwrap } from '../../../api/types';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Button } from '../../../shared/components/ui/Button';
import { useAuthStore } from '../../../store/authStore';

const read = (url) => api.get(url).then(unwrap);
const errorMessage = (e) => e?.response?.data?.error?.message || e?.response?.data?.message || e?.message || 'Request failed. Please try again.';
const actionErrorMessage = (e) => {
  const status = e?.response?.status;
  const message = errorMessage(e);
  if (status === 403 || /service is disabled/i.test(message)) return `AddisPay has disabled this service for the merchant account. Ask AddisPay to enable ${/revers/i.test(message) ? 'reversals' : 'refunds'}; retrying in the app will not enable it.`;
  if (status === 404) return 'AddisPay could not find the endpoint or transaction. Verify the merchant API version and transaction ID with AddisPay.';
  return message;
};
const date = (v) => v ? new Date(v).toLocaleString() : '—';

function ProviderPanel({ title, query, emptyText, children }) {
  return <section className="card p-5 space-y-3">
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold text-navy-900">{title}</h2><Button variant="ghost" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw size={14} className={`mr-1 ${query.isFetching ? 'animate-spin' : ''}`}/>{query.isFetching ? 'Refreshing…' : 'Refresh'}</Button></div>
    {query.isLoading ? <div className="text-sm text-ink-500">Loading {title.toLowerCase()}…</div> : query.isError ? <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><p className="flex items-center gap-2"><AlertCircle size={16}/>{errorMessage(query.error)}</p><Button variant="ghost" className="mt-2" onClick={() => query.refetch()}>Try again</Button></div> : query.data ? <>{children || <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-ink-50 p-3 text-xs">{JSON.stringify(query.data, null, 2)}</pre>}</> : <p className="text-sm text-ink-500">{emptyText}</p>}
  </section>;
}

export default function PaymentDetailPage() {
  const { id } = useParams();
  const user = useAuthStore((s) => s.user);
  const roles = user?.roles || [user?.user_type];
  const canManageProviderPayment = roles.some((r) => ['lawyer', 'admin', 'finance'].includes(r));
  const isAdmin = roles.some((r) => ['admin', 'finance'].includes(r));
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [amountEtb, setAmountEtb] = useState('');
  const paymentQ = useQuery({ queryKey: ['payments', id], queryFn: () => read(`/payments/${id}`), retry: 1 });
  const p = paymentQ.data;
  const isAddisPay = p?.gateway?.toLowerCase() === 'addispay';
  const detailsQ = useQuery({ queryKey: ['payments', id, 'addispay-details'], queryFn: () => read(`/payments/${id}/addispay/details`), enabled: isAddisPay && p?.status !== 'success', retry: 1 });
  const statusQ = useQuery({ queryKey: ['payments', id, 'addispay-status'], queryFn: () => read(`/payments/${id}/addispay/status`), enabled: isAddisPay, retry: 1 });
  const receiptQ = useQuery({ queryKey: ['payments', id, 'addispay-receipt'], queryFn: () => read(`/payments/${id}/addispay/receipt`), enabled: isAddisPay, retry: 1 });
  const eventsQ = useQuery({ queryKey: ['payments', id, 'addispay-events'], queryFn: () => read(`/payments/${id}/addispay/events`), enabled: isAddisPay && isAdmin, retry: 1 });
  const action = useMutation({
    mutationFn: ({ type, body }) => api.post(`/payments/${id}/addispay/${type}`, body).then(unwrap),
    onSuccess: async () => { setReason(''); setAmountEtb(''); await Promise.all([statusQ.refetch(), detailsQ.refetch(), qc.invalidateQueries({ queryKey: ['payments', id] })]); },
  });

  if (paymentQ.isLoading) return <main className="max-w-5xl mx-auto p-5"><div className="card p-8 text-center text-ink-500">Loading payment…</div></main>;
  if (paymentQ.isError || !p) return <main className="max-w-5xl mx-auto p-5 space-y-4"><Link to="/app/payments" className="inline-flex items-center gap-2 text-sm text-brand-700"><ArrowLeft size={16}/> Payments</Link><div role="alert" className="card p-6"><h1 className="font-semibold text-rose-800">Payment could not be loaded</h1><p className="mt-2 text-sm text-ink-600">{errorMessage(paymentQ.error)}</p><Button className="mt-4" onClick={() => paymentQ.refetch()}>Try again</Button></div></main>;

  const minor = Number(p.amount_minor ?? Math.round(Number(p.amount || 0) * 100));
  const txId = p.addispay_transaction_id || p.gateway_txn_id || 'Not available yet';
  const paymentMethod = String(p.payment_provider || p.method || p.gateway_response?.selected_bank || statusQ.data?.data?.payment_method || '').toLowerCase().replaceAll('_', '').replaceAll('-', '');
  const supported = !paymentMethod || ['telebirr', 'cbebirr', 'mpesa'].includes(paymentMethod);
  const canAct = isAddisPay && canManageProviderPayment && p.status === 'success' && supported && txId !== 'Not available yet';
  const submit = (type) => {
    const reasonValue = reason.trim();
    if (reasonValue.length < 3) return;
    if (!window.confirm(type === 'refund' ? 'Send this refund request to AddisPay?' : 'Send this reversal request to AddisPay?')) return;
    const body = type === 'refund' ? { reason: reasonValue, amount_minor: Math.round(Number(amountEtb) * 100) } : { reason: reasonValue };
    action.mutate({ type: type === 'reversal' ? 'reversal' : 'refund', body });
  };

  return <main className="max-w-5xl mx-auto p-5 space-y-5">
    <div className="flex items-center justify-between"><Link to="/app/payments" className="inline-flex items-center gap-2 text-sm text-brand-700"><ArrowLeft size={16}/> Payments</Link><Button variant="ghost" onClick={() => window.print()}><Printer size={15} className="mr-2"/>Print</Button></div>
    <section className="card p-5">
      <div className="flex items-start justify-between gap-4"><div><h1 className="text-xl font-bold text-navy-900">Payment detail</h1><p className="mt-1 break-all font-mono text-sm">{p.payment_reference || p._id}</p></div><span className="rounded-full bg-ink-50 px-3 py-1 text-sm capitalize">{p.status || 'unknown'}</span></div>
      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div><dt className="text-ink-500">Amount</dt><dd className="font-semibold"><AmountDisplay amountMinor={minor} currency={p.currency || 'ETB'}/></dd></div>
        <div><dt className="text-ink-500">Payment method</dt><dd className="font-medium uppercase">{p.payment_provider || p.method || p.gateway_response?.selected_bank || statusQ.data?.data?.payment_method || 'Not provided by AddisPay'}</dd></div>
        <div><dt className="text-ink-500">Gateway</dt><dd className="font-medium">{p.gateway || '—'}</dd></div>
        <div><dt className="text-ink-500">AddisPay transaction ID</dt><dd className="break-all font-mono">{txId}</dd></div>
        <div><dt className="text-ink-500">AddisPay order UUID</dt><dd className="break-all font-mono">{p.addispay_uuid || '—'}</dd></div>
        <div><dt className="text-ink-500">Created</dt><dd>{date(p.created_at)}</dd></div>
        <div><dt className="text-ink-500">Paid at</dt><dd>{date(p.paid_at)}</dd></div>
        <div><dt className="text-ink-500">Invoice</dt><dd>{p.invoice_id ? <Link className="text-brand-700 hover:underline" to={`/app/invoices/${p.invoice_id}`}>{p.invoice_id}</Link> : '—'}</dd></div>
        {p.failure_reason && <div className="sm:col-span-2"><dt className="text-ink-500">Failure reason</dt><dd className="text-rose-700">{p.failure_reason}</dd></div>}
      </dl>
    </section>

    {isAddisPay && <>
      <ProviderPanel title="AddisPay payment status" query={statusQ} emptyText="No status response was returned.">
        {statusQ.data?.data ? <div className="grid gap-3 text-sm sm:grid-cols-2">{Object.entries(statusQ.data.data).map(([k,v])=><div key={k}><p className="text-ink-500">{k.replaceAll('_',' ')}</p><p className="break-all font-medium">{v == null || v === '' ? '—' : String(v)}</p></div>)}</div> : null}
      </ProviderPanel>
      {p.status === 'success' ? <section className="card p-5"><h2 className="font-semibold text-navy-900">AddisPay order details</h2><p className="mt-2 text-sm text-ink-600">This order is already processed. AddisPay’s status response above contains the complete available transaction details; its order lookup is intended for orders awaiting processing.</p></section> : <ProviderPanel title="AddisPay order details" query={detailsQ} emptyText="No order details were returned."/>}
      <ProviderPanel title="AddisPay receipt" query={receiptQ} emptyText="No receipt is available for this order.">
        {receiptQ.data?.content ? <div className="space-y-3">{receiptQ.data.encoding === 'base64' && receiptQ.data.content_type === 'application/pdf' ? <object className="h-[70vh] w-full" type="application/pdf" data={`data:application/pdf;base64,${receiptQ.data.content}`}><p>PDF preview unavailable. <a className="text-brand-700 underline" download="addispay-receipt.pdf" href={`data:application/pdf;base64,${receiptQ.data.content}`}>Download receipt</a></p></object> : receiptQ.data.content_type?.includes('html') ? <iframe title="AddisPay receipt" sandbox="" className="h-[70vh] w-full rounded-lg border" srcDoc={receiptQ.data.content}/> : <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-ink-50 p-4 text-sm">{receiptQ.data.content}</pre>}<Button variant="ghost" onClick={() => window.print()}><Printer size={14} className="mr-2"/>Print receipt</Button></div> : receiptQ.data?.data ? <div className="space-y-3">{receiptQ.data.receipt_available === false && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{receiptQ.data.notice} This is a transaction summary, not an AddisPay-issued receipt.</p>}<pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-ink-50 p-4 text-sm">{JSON.stringify(receiptQ.data.data, null, 2)}</pre><Button variant="ghost" onClick={() => window.print()}><Printer size={14} className="mr-2"/>Print transaction summary</Button></div> : null}
      </ProviderPanel>
      {isAdmin && <ProviderPanel title="Payment event log (admin only)" query={eventsQ} emptyText="No AddisPay payment events have been logged.">
        {eventsQ.data?.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Time</th><th className="p-2">Event</th><th className="p-2">Outcome</th><th className="p-2">Actor</th><th className="p-2">Provider status</th><th className="p-2">Error</th></tr></thead><tbody>{eventsQ.data.map((e)=><tr key={e._id} className="border-b last:border-0"><td className="p-2 whitespace-nowrap">{date(e.created_at)}</td><td className="p-2">{e.operation}</td><td className="p-2">{e.outcome}</td><td className="p-2">{e.actor_id || '—'}<div className="text-xs text-ink-500">{(e.actor_roles||[]).join(', ')}</div></td><td className="p-2">{e.provider_status || e.provider_response_code || '—'}</td><td className="p-2">{e.error_type || e.error_code || '—'}</td></tr>)}</tbody></table></div> : null}
      </ProviderPanel>}
      {canManageProviderPayment && <section className="card space-y-4 p-5">
        <div><h2 className="font-semibold text-navy-900">AddisPay refund and reversal</h2><p className="mt-1 text-sm text-ink-600">These actions go directly to AddisPay and do not change the existing wallet refund or withdrawal workflows. AddisPay supports them for Telebirr, CBE Birr, and M-Pesa.</p></div>
        {p.status !== 'success' && <p className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"><Clock3 size={16}/>Provider actions are available only for successful payments.</p>}
        {isAddisPay && p.status === 'success' && !supported && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">This payment method is not supported for AddisPay refunds or reversals.</p>}
        {isAddisPay && p.status === 'success' && supported && txId === 'Not available yet' && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">The provider transaction ID is not available yet. Refresh status to retrieve it before submitting an action.</p>}
        <div><label htmlFor="provider-reason" className="mb-1 block text-sm font-medium">Reason</label><input id="provider-reason" className="input w-full" value={reason} onChange={e=>setReason(e.target.value)} minLength={3} maxLength={250} placeholder="customer_request"/></div>
        {canAct && <div className="flex flex-wrap items-end gap-3"><div><label htmlFor="provider-amount" className="mb-1 block text-sm font-medium">Refund amount (ETB)</label><input id="provider-amount" className="input w-48" type="number" min="0.01" step="0.01" max={minor / 100} value={amountEtb} onChange={e=>setAmountEtb(e.target.value)} placeholder={`Up to ${(minor/100).toFixed(2)}`}/></div><Button disabled={action.isPending || reason.trim().length<3 || !Number(amountEtb) || Number(amountEtb) > minor / 100} onClick={()=>submit('refund')}>{action.isPending ? 'Submitting…' : 'Submit AddisPay refund'}</Button><Button variant="ghost" disabled={action.isPending || reason.trim().length<3} onClick={()=>submit('reversal')}>{action.isPending ? 'Submitting…' : 'Submit reversal'}</Button></div>}
        {action.isError && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><p className="flex items-center gap-2"><AlertCircle size={16}/>{actionErrorMessage(action.error)}</p><p className="mt-1">No local wallet balance was changed. Check the AddisPay status before retrying a request that may have reached the provider.</p></div>}
        {action.isSuccess && <p role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>Request accepted by AddisPay. Review provider status and receipt for the final result.</p>}
      </section>
      }
    </>}
  </main>;
}
