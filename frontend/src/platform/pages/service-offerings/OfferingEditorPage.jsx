import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useOffering, useCreateOffering, useUpdateOffering } from '../../../hooks/queries/useServiceOfferingsQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export default function OfferingEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();

  const existing = useOffering(isNew ? undefined : id);
  const create = useCreateOffering();
  const update = useUpdateOffering();

  const [form, setForm] = useState({
    title: '', 
    description: '', 
    pricing_type: 'fixed',
    price_minor: 0, 
    currency: 'ETB',
    lead_time_days: 3, 
    terms_of_service: '',
  });

  useEffect(() => {
    if (existing.data) {
      setForm((f) => ({ 
        ...f, 
        ...existing.data,
        price_minor: Number(existing.data.price_minor || 0),
        lead_time_days: Number(existing.data.lead_time_days || 3),
      }));
    }
  }, [existing.data]);

   const onSubmit = async (e) => {
    e.preventDefault();
    try {
      // ★ FIX: Only send the fields allowed by the schema
      const payload = {
        title: form.title,
        description: form.description || null,
        pricing_type: form.pricing_type,
        price_minor: Number(form.price_minor) || 0,
        lead_time_days: Number(form.lead_time_days) || 0,
        deliverable_template_url: form.deliverable_template_url || null,
        terms_of_service: form.terms_of_service || null,
        is_active: form.is_active ?? true,
      };

      if (isNew) {
        await create.mutateAsync(payload);
      } else {
        await update.mutateAsync({ id, body: payload });
      }
      toast.success(isNew ? 'Offering created' : 'Saved');
      navigate('/app/service-offerings');
    } catch (err) { 
      toast.error(err?.response?.data?.error?.message || 'Failed to save'); 
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 max-w-[800px] mx-auto">
      <form onSubmit={onSubmit} className="space-y-6 bg-white rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] p-8">
        <h1 className="text-2xl font-bold text-slate-900">
          {isNew ? 'Create New Service Offering' : 'Edit Offering'}
        </h1>

        <div className="space-y-5">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Title</label>
            <Input placeholder="e.g. Commercial Contract Drafting" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Description</label>
            <textarea className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all min-h-[120px]" 
              placeholder="Draft a commercial contract..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Lead time (days)</label>
              <Input type="number" min="1" value={form.lead_time_days}
                onChange={(e) => setForm({ ...form, lead_time_days: e.target.value })} required />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Pricing Type</label>
              <select 
                className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all"
                value={form.pricing_type}
                onChange={(e) => setForm({ ...form, pricing_type: e.target.value })}
              >
                <option value="fixed">Fixed</option>
                <option value="variable">Variable</option>
                <option value="hourly">Hourly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Price (Minor Units)</label>
              <Input type="number" min="0" value={form.price_minor}
                onChange={(e) => setForm({ ...form, price_minor: e.target.value })} required />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Currency</label>
              <Input value={form.currency} disabled className="bg-slate-50 cursor-not-allowed" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Terms of Service</label>
            <textarea className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all min-h-[80px]" 
              placeholder="Deliverable within 5 business days..."
              value={form.terms_of_service}
              onChange={(e) => setForm({ ...form, terms_of_service: e.target.value })} />
          </div>
        </div>

        <div className="flex gap-3 pt-4 border-t border-slate-100">
          <Button type="submit" disabled={create.isPending || update.isPending} className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
            {create.isPending || update.isPending ? 'Saving...' : 'Save Offering'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => navigate(-1)} className="border border-slate-200">Cancel</Button>
        </div>
      </form>
    </div>
  );
}