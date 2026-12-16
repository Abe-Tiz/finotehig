import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useCreateInvoice } from '../../../hooks/queries/useInvoicesQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { LineItemsEditor } from './components/LineItemsEditor';
import { usePublicConfig } from '../../../hooks/queries/usePublicQuery';

export default function InvoiceNew() {
  const navigate = useNavigate();
  const create = useCreateInvoice();
  const { data: platformConfig } = usePublicConfig();
  const [form, setForm] = useState({
    client_email: '',
    case_id: '',
    currency: 'ETB',
    notes: '',
    line_items: [{ description: '', quantity: 1, unit_price_minor: 0 }],
  });

  useEffect(() => {
    if (platformConfig?.currency) setForm((current) => ({ ...current, currency: platformConfig.currency }));
  }, [platformConfig?.currency]);

  const subtotal = form.line_items.reduce(
    (s, li) => s + (li.quantity || 0) * (li.unit_price_minor || 0),
    0,
  );
  const vatRate = Number(platformConfig?.vat_rate ?? 0.15);
  const tax = Math.round(subtotal * (Number.isFinite(vatRate) ? vatRate : 0));
  const total = subtotal + tax;

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await create.mutateAsync(form);
      const id = res?.data?.data?.id || res?.data?.data?._id;
      toast.success('Invoice created');
      navigate(id ? `/app/invoices/${id}` : '/app/invoices');
    } catch (err) { toast.error(err?.message || 'Failed to create invoice'); }
  };

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">New invoice</h1>

      <div className="card card-body space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Client email</label>
            <Input type="email" value={form.client_email}
              onChange={(e) => setForm({ ...form, client_email: e.target.value })} required />
          </div>
          <div>
            <label className="label">Case ID (optional)</label>
            <Input value={form.case_id}
              onChange={(e) => setForm({ ...form, case_id: e.target.value })} />
          </div>
        </div>

        <LineItemsEditor
          items={form.line_items}
          onChange={(line_items) => setForm({ ...form, line_items })}
        />

        <div className="space-y-2 border-t border-ink-200 pt-3">
          <div className="flex justify-between text-sm"><span className="text-ink-500">Subtotal</span><AmountDisplay amountMinor={subtotal} currency={form.currency} /></div>
          <div className="flex justify-between text-sm"><span className="text-ink-500">VAT ({(vatRate * 100).toLocaleString()}%)</span><AmountDisplay amountMinor={tax} currency={form.currency} /></div>
          <div className="flex justify-between border-t border-ink-100 pt-2"><span className="font-semibold text-navy-900">Total</span><span className="text-xl font-semibold text-navy-900"><AmountDisplay amountMinor={total} currency={form.currency} /></span></div>
        </div>

        <div>
          <label className="label">Notes</label>
          <textarea className="input min-h-[80px]" value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>

        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create invoice'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </div>
    </form>
  );
}
