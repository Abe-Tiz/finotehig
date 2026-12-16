// src/platform/pages/cases/CaseNewPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Save, X } from 'lucide-react';

import { useCreateCase } from '../../../hooks/queries/useCasesQuery';
import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Select } from '../../../shared/components/ui/Select';
import { useAuthStore } from '../../../store/authStore';

import { CustomerPicker } from './components/CustomerPicker';
import { CreateCustomerDialog } from './components/CreateCustomerDialog';
import { CategoryPicker } from './components/CategoryPicker';

const PRIORITIES = [
  { value: 'low',    label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high',   label: 'High' },
];

export default function CaseNewPage() {
  const navigate = useNavigate();
  const create = useCreateCase();
  const user = useAuthStore((s) => s.user);

  const [form, setForm] = useState({
    title: '',
    description: '',
    customer_id: '',
    customer: null,
    category_id: '',
    tags: '',
    priority: 'medium',
  });

  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.customer_id) return toast.error('Pick a client first');
    if (!form.title.trim()) return toast.error('Give the case a title');

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        lawyer_id: user?.id,
        customer_id: form.customer_id,
        category_id: form.category_id || undefined,
        tags: form.tags
          ? form.tags.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
        priority: form.priority,
      };

      const res = await create.mutateAsync(payload);
      const caseId = res?.data?.data?._id || res?.data?.data?.id;
      toast.success('Case created');
      navigate(`/app/cases/${caseId}`);
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      const msg = err?.response?.data?.error?.message;
      const fields = err?.response?.data?.error?.details?.fields;

      if (code === 'validation_error') {
        const summary = fields
          ? Object.keys(fields)
              .map((f) => `${f}: ${fields[f].join(', ')}`)
              .join(' | ')
          : msg || 'Validation failed';
        toast.error(summary);
      } else if (code === 'permission_denied') {
        toast.error('You do not have permission to create cases.');
      } else {
        toast.error(msg || 'Failed to create case');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">New case</h1>
        <p className="text-sm text-ink-500 mt-1">
          Open a new matter. You can link appointments and consultations after saving.
        </p>
      </div>

      <Card>
        <div className="card-header font-semibold text-navy-900">Case details</div>
        <div className="card-body space-y-4">
          <div>
            <label className="label">Title</label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Vendor Contract Dispute"
              required
            />
          </div>
          <div>
            <label className="label">Description</label>
            <Textarea
              rows={5}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Summarize the matter…"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CategoryPicker
              value={form.category_id}
              onChange={(id) => setForm({ ...form, category_id: id })}
            />
            <div>
              <label className="label">Priority</label>
              <Select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                options={PRIORITIES}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Tags (comma separated)</label>
              <Input
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="contract, commercial"
              />
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="card-header font-semibold text-navy-900">Client</div>
        <div className="card-body">
          <CustomerPicker
            value={form.customer_id}
            onChange={(id, c) =>
              setForm({ ...form, customer_id: id, customer: c })
            }
            onCreateNew={() => setCreateCustomerOpen(true)}
          />
        </div>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
          <X size={14} className="mr-1" /> Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          <Save size={14} className="mr-1" />
          {submitting ? 'Creating…' : 'Create case'}
        </Button>
      </div>

      <CreateCustomerDialog
        open={createCustomerOpen}
        onClose={() => setCreateCustomerOpen(false)}
        onCreated={(id, c) =>
          setForm({ ...form, customer_id: id, customer: c })
        }
      />
    </form>
  );
}