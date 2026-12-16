import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import { useRequestConsultation } from '../../../hooks/queries/useConsultationsQuery';
import { api } from '../../../api/client';
import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { FormField } from '../../../shared/components/form/FormField';
import { Skeleton } from '../../../shared/components/ui/Skeleton';

export default function ConsultationRequestPage() {
  const navigate = useNavigate();
  const request = useRequestConsultation();

  const [form, setForm] = useState({
    lawyer_id: '',
    mode: 'chat',
    case_id: '',
    topic: '',
  });

  // 1. Fetch Lawyers
  const { data: lawyers = [], isLoading: lawyersLoading, error: lawyersError } = useQuery({
    queryKey: ['lawyers', 'list'],
    queryFn: async () => {
      const res = await api.get('/lawyers', { params: { limit: 100 } });
      const payload = res.data?.data;
      return Array.isArray(payload) ? payload : (payload?.items ?? []);
    },
    staleTime: 60_000,
  });

  // 2. Fetch Customer Cases for the selected lawyer
  const { data: cases, isLoading: casesLoading } = useQuery({
    queryKey: ['cases', 'customer', 'lawyer', form.lawyer_id],
    queryFn: async () => {
      const res = await api.get('/cases', { 
        params: { lawyer_id: form.lawyer_id, page: 1, page_size: 50 } 
      });
      const payload = res?.data?.data ?? res?.data ?? res;
      return Array.isArray(payload) ? payload : (payload?.items ?? []);
    },
    enabled: Boolean(form.lawyer_id), // Only fetch when a lawyer is selected
  });

  // 3. Filter out closed/archived cases
  const activeCases = useMemo(() => {
    return (cases || []).filter(c => !['closed', 'archived'].includes(c.status));
  }, [cases]);

  // Reset case selection if lawyer changes
  useEffect(() => {
    setForm(prev => ({ ...prev, case_id: '' }));
  }, [form.lawyer_id]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.lawyer_id) return toast.error('Select a lawyer');
    
    try {
      await request.mutateAsync({
        lawyer_id: form.lawyer_id,
        mode: form.mode,
        case_id: form.case_id || undefined, // Backend auto-creates if undefined
        fee_minor: 0,
        topic: form.topic,
      });
      toast.success('Consultation requested');
      navigate('/app/consultations');
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Failed to request');
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <header>
        <h1 className="text-2xl font-bold text-navy-900">Request Consultation</h1>
        <p className="text-sm text-ink-500">Get legal advice from a verified lawyer.</p>
      </header>
      
      <Card>
        <form onSubmit={onSubmit} className="p-6 space-y-5">
          <FormField label="Select Lawyer" htmlFor="lawyer_id">
            <select
              id="lawyer_id"
              className="input"
              value={form.lawyer_id}
              onChange={(e) => setForm({ ...form, lawyer_id: e.target.value })}
              disabled={lawyersLoading}
              required
            >
              <option value="">
                {lawyersLoading
                  ? 'Loading lawyers…'
                  : lawyersError
                    ? 'Failed to load lawyers'
                    : 'Choose a lawyer...'}
              </option>
              {lawyers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.full_name} ({l.specialties?.[0] || 'General'})
                </option>
              ))}
            </select>
            {!lawyersLoading && !lawyersError && lawyers.length === 0 && (
              <p className="mt-1 text-xs text-amber-600">
                No verified lawyers are available right now.
              </p>
            )}
          </FormField>

          <FormField label="Consultation Mode" htmlFor="mode">
            <select
              id="mode"
              className="input"
              value={form.mode}
              onChange={(e) => setForm({ ...form, mode: e.target.value })}
            >
              <option value="chat">Secure Chat</option>
              <option value="voice">Voice Call</option>
              <option value="video">Video Call</option>
            </select>
          </FormField>

          <FormField label="Case Workspace" htmlFor="case_id">
            {!form.lawyer_id ? (
              <div className="input bg-ink-50 text-ink-500 cursor-not-allowed flex items-center">
                Select a lawyer first to see available cases
              </div>
            ) : casesLoading ? (
              <Skeleton className="h-10" />
            ) : (
              <div className="space-y-1.5">
                <select
                  id="case_id"
                  className="input"
                  value={form.case_id}
                  onChange={(e) => setForm({ ...form, case_id: e.target.value })}
                >
                  <option value="">➕ Start a new Case workspace (Auto-generated)</option>
                  
                  {activeCases.length > 0 && (
                    <optgroup label="Or link to an existing open case:">
                      {activeCases.map((c) => (
                        <option key={c._id || c.id} value={c._id || c.id}>
                          {c.case_number} — {c.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <p className="text-xs text-ink-500">
                  If left blank, the system will automatically generate a new case for this consultation.
                </p>
              </div>
            )}
          </FormField>

          <FormField label="Briefly describe your issue" htmlFor="topic">
            <Textarea
              id="topic"
              rows={4}
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              placeholder="What do you need help with?"
            />
          </FormField>

          <div className="flex justify-end pt-4 border-t border-ink-100">
            <Button type="submit" disabled={request.isPending}>
              {request.isPending ? 'Sending…' : 'Request Consultation'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}