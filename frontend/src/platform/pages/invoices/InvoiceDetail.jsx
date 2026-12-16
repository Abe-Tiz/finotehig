import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Printer, AlertCircle, User,
  CheckCircle2, FileText, Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useInvoice, usePayInvoiceWithWallet } from '../../../hooks/queries/useInvoicesQuery';
import { usePaymentToggle } from '../../../hooks/queries/useSettingsQuery';
import { useAuthStore } from '../../../store/authStore';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Button } from '../../../shared/components/ui/Button';
import { VoidInvoiceDialog } from './components/VoidInvoiceDialog';

export default function InvoiceDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const inv = useInvoice(id);
  const payWallet = usePayInvoiceWithWallet();
  const { data: toggleData } = usePaymentToggle();
  const [showVoid, setShowVoid] = useState(false);
  const [partialEtb, setPartialEtb] = useState('');
  const [showPartial, setShowPartial] = useState(false);

  if (inv.isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[600px] w-full rounded-3xl" />
      </div>
    );
  }

  if (!inv.data) {
    return (
      <div className="max-w-4xl mx-auto card p-12 text-center">
        <AlertCircle size={48} className="mx-auto text-rose-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900">Invoice not found</h2>
        <p className="text-slate-500 mt-2">The invoice you are looking for does not exist or has been deleted.</p>
        <Link to="/app/invoices">
          <Button className="mt-6 bg-slate-900 text-white">Back to Invoices</Button>
        </Link>
      </div>
    );
  }

  const i = inv.data;
  const isPilotMode = toggleData?.pilot_mode === true || toggleData?.global === false;
  const isWalletPaused = toggleData?.wallet_enabled === false;
  const canVoid = i.status !== 'paid' && i.status !== 'void';
  const myId = String(user?.id || user?._id || '');
  const remainingMinor = Math.max((i.total_minor || 0) - (i.amount_paid_minor || 0), 0);
  const canPayWallet =
    !isPilotMode && !isWalletPaused &&
    i.status !== 'paid' &&
    i.status !== 'void' &&
    (String(i.payer_id) === myId || user?.user_type === 'customer');

  const onPayWithWallet = async (customMinor = null) => {
    try {
      await payWallet.mutateAsync(
        customMinor ? { id, amount_minor: customMinor } : id,
      );
      toast.success(customMinor ? 'Partial wallet payment applied' : 'Invoice paid from wallet');
      setShowPartial(false);
      setPartialEtb('');
    } catch (e) {
      toast.error(
        e?.response?.data?.error?.message ||
        e?.response?.data?.message ||
        'Wallet payment failed'
      );
    }
  };

  // Status Badge helper
  const getStatusBadge = (status) => {
    const s = String(status || 'draft').toLowerCase();
    if (s === 'paid') return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle2 size={14}/> Paid</span>;
    if (s === 'overdue') return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200"><AlertCircle size={14}/> Overdue</span>;
    if (s === 'void') return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200 line-through">Void</span>;
    return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200"><Clock size={14}/> {s}</span>;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 animate-in fade-in duration-500">
      
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={() => navigate('/app/invoices')} className="px-2">
            <ArrowLeft size={20} className="text-slate-500" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              Invoice {i.number || i.invoice_number}
              {getStatusBadge(i.status)}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Created on {i.created_at ? new Date(i.created_at).toLocaleDateString(undefined, { dateStyle: 'long' }) : '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button variant="ghost" onClick={() => window.print()} className="border border-slate-200 bg-white">
            <Printer size={16} className="mr-2" /> Print
          </Button>
          {canPayWallet && (
            <>
              <Button
                onClick={() => onPayWithWallet()}
                disabled={payWallet.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Wallet size={16} className="mr-2" />
                {payWallet.isPending ? t('wallet.topup_processing') : t('wallet.pay_with_wallet')}
              </Button>
              {remainingMinor > 100 && (
                <Button
                  variant="ghost"
                  onClick={() => setShowPartial((v) => !v)}
                  className="border border-emerald-200 text-emerald-700 bg-emerald-50"
                >
                  {t('wallet.partial_pay')}
                </Button>
              )}
            </>
          )}
          {canVoid && (
            <Button variant="danger" onClick={() => setShowVoid(true)} className="bg-rose-50 text-rose-600 hover:bg-rose-100 border-none shadow-none">
              Void Invoice
            </Button>
          )}
        </div>
      </div>

      {showPartial && canPayWallet && (
        <div className="card card-body flex flex-col sm:flex-row sm:items-end gap-3 bg-emerald-50/50 border-emerald-200">
          <div className="flex-1">
            <label className="label text-xs">Partial Payment Amount (ETB) — Remaining: {(remainingMinor / 100).toFixed(2)} ETB</label>
            <input
              type="number"
              min="0.01"
              max={(remainingMinor / 100).toFixed(2)}
              step="0.01"
              className="input w-full bg-white"
              value={partialEtb}
              onChange={(e) => setPartialEtb(e.target.value)}
              placeholder="e.g. 500.00"
            />
          </div>
          <Button
            onClick={() => {
              const minor = Math.round((Number(partialEtb) || 0) * 100);
              if (minor <= 0 || minor > remainingMinor) {
                toast.error('Enter an amount between 0.01 ETB and remaining balance.');
                return;
              }
              onPayWithWallet(minor);
            }}
            disabled={payWallet.isPending}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            Pay Partial Amount
          </Button>
        </div>
      )}

      {/* Main Invoice Document Paper */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
        
        {/* Invoice Header */}
        <div className="p-8 sm:p-12 border-b border-slate-100 flex flex-col sm:flex-row justify-between gap-8">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-black text-2xl text-slate-900 tracking-tight">
              <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center">
                <FileText size={16} className="text-white" />
              </div>
              Catchy Finote-hig
            </div>
            <p className="text-sm text-slate-500">Legal & Consultancy Services</p>
            <p className="text-sm text-slate-500">Addis Ababa, Ethiopia</p>
          </div>

          <div className="sm:text-right space-y-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Billed To</div>
              <div className="font-bold text-slate-900 flex items-center sm:justify-end gap-2">
                <User size={14} className="text-slate-400" /> {i.client_name || 'Client'}
              </div>
              {i.client_email && <div className="text-sm text-slate-500 mt-1">{i.client_email}</div>}
            </div>
          </div>
        </div>

        {/* Invoice Line Items */}
        <div className="p-8 sm:p-12">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[500px]">
              <thead>
                <tr className="border-b-2 border-slate-100 text-slate-400 text-xs uppercase tracking-wider">
                  <th className="text-left py-4 font-bold">Description</th>
                  <th className="text-center py-4 font-bold">Qty</th>
                  <th className="text-right py-4 font-bold">Unit Price</th>
                  <th className="text-right py-4 font-bold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(i.line_items || []).map((li, idx) => (
                  <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 pr-4 font-medium text-slate-800">
                      {li.description}
                    </td>
                    <td className="py-4 text-center text-slate-600">
                      {li.qty ?? li.quantity ?? 1}
                    </td>
                    <td className="py-4 text-right text-slate-600">
                      <AmountDisplay amountMinor={li.unit_price_minor || 0} currency={i.currency || 'ETB'} />
                    </td>
                    <td className="py-4 text-right font-bold text-slate-900">
                      <AmountDisplay amountMinor={li.total_minor ?? ((li.qty ?? li.quantity ?? 1) * (li.unit_price_minor || 0))} currency={i.currency || 'ETB'} />
                    </td>
                  </tr>
                ))}
                {(!i.line_items || i.line_items.length === 0) && (
                  <tr>
                    <td colSpan="4" className="py-8 text-center text-slate-500 italic">No line items provided.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Total Summary */}
          <div className="mt-8 flex flex-col sm:flex-row justify-end">
            <div className="w-full sm:w-1/2 lg:w-1/3 bg-slate-50 rounded-2xl p-6 border border-slate-100">
              <div className="flex justify-between items-center text-sm text-slate-500 mb-2">
                <span>Subtotal</span>
                <AmountDisplay amountMinor={i.subtotal_minor || i.total_minor || 0} currency={i.currency || 'ETB'} />
              </div>
              {i.tax_minor > 0 && (
                <div className="flex justify-between items-center text-sm text-slate-500 mb-4">
                  <span>Tax (VAT)</span>
                  <AmountDisplay amountMinor={i.tax_minor || 0} currency={i.currency || 'ETB'} />
                </div>
              )}
              <div className="flex justify-between items-center border-t border-slate-200 pt-4 mt-4">
                <span className="font-bold text-slate-900">Total Due</span>
                <span className="text-2xl font-extrabold text-brand-700">
                  <AmountDisplay amountMinor={i.total_minor || 0} currency={i.currency || 'ETB'} />
                </span>
              </div>
            </div>
          </div>

          {/* Notes Section */}
          {i.notes && (
            <div className="mt-12 pt-8 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3">Notes / Terms</h4>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                {i.notes}
              </p>
            </div>
          )}
        </div>
      </div>

      <VoidInvoiceDialog open={showVoid} onClose={() => setShowVoid(false)} invoiceId={id} />
    </div>
  );
}

// Dummy Clock icon to prevent import error if not imported from lucide
function Clock({ size, className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10"></circle>
      <polyline points="12 6 12 12 16 14"></polyline>
    </svg>
  );
}
