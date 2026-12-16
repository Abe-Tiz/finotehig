import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { CalendarClock, AlertCircle } from 'lucide-react';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import * as sApi from '../../../../api/endpoints/settings'; 
import { Button } from '../../../../shared/components/ui/Button';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Input } from '../../../../shared/components/ui/Input';
import { debug } from '../../../../lib/debug';

const log = debug('toggle');

export function ScheduleToggleDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ enabled: true, scheduled_for: '', reason: '' });
  const qc = useQueryClient();

  const schedule = useMutation({
    mutationFn: (payload) => {
      log.info('scheduling toggle', payload);
      return sApi.updatePaymentToggle(payload); 
    },
    onSuccess: () => {
      toast.success(t('paymentToggle.scheduled_success'));
      qc.invalidateQueries({ queryKey: ['payment-toggle-logs'] });
      setOpen(false);
      setForm({ enabled: true, scheduled_for: '', reason: '' });
    },
    onError: (e) => {
      log.err('schedule failed', e);
      toast.error(e?.response?.data?.error?.message || e?.message || 'Failed to schedule');
    },
  });

  const submit = (e) => {
    e.preventDefault();
    if (!form.reason || form.reason.trim().length < 3) {
      return toast.error(t('paymentToggle.reason_short'));
    }
    if (!form.scheduled_for) {
      return toast.error(t('paymentToggle.select_date'));
    }

    schedule.mutate({
      scope: 'global', // ✅ Hardcoded to global
      enabled: form.enabled,
      reason: form.reason,
      scheduled_for: new Date(form.scheduled_for).toISOString(),
    });
  };

  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} tooltip={t('paymentToggle.schedule_help')}>
        <CalendarClock size={14} className="mr-1.5" /> {t('paymentToggle.schedule')}
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title={t('paymentToggle.schedule_title')}>
        <form onSubmit={submit} className="space-y-5">
          <div className="bg-blue-50 text-blue-800 p-3 rounded-lg text-sm flex gap-2 items-start">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <p>{t('paymentToggle.schedule_description')}</p>
          </div>

          <div>
            <label className="label text-xs font-bold text-slate-500 uppercase">{t('paymentToggle.action')}</label>
            <select 
              className="input mt-1" 
              value={String(form.enabled)} 
              onChange={(e) => setForm({ ...form, enabled: e.target.value === 'true' })}
            >
              <option value="true">{t('paymentToggle.turn_on')}</option>
              <option value="false">{t('paymentToggle.turn_off')}</option>
            </select>
          </div>

          <div>
            <label className="label text-xs font-bold text-slate-500 uppercase">{t('paymentToggle.execute_at')}</label>
            <Input 
              type="datetime-local" 
              value={form.scheduled_for} 
              onChange={(e) => setForm({ ...form, scheduled_for: e.target.value })} 
              className="mt-1"
              required
            />
          </div>

          <div>
            <label className="label text-xs font-bold text-slate-500 uppercase">{t('paymentToggle.audit_reason')}</label>
            <Input 
              value={form.reason} 
              onChange={(e) => setForm({ ...form, reason: e.target.value })} 
              placeholder={t('paymentToggle.schedule_placeholder')}
              className="mt-1"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('wallet.cancel')}
            </Button>
            <Button type="submit" disabled={schedule.isPending} className="bg-brand-500 text-white">
              {schedule.isPending ? t('paymentToggle.scheduling') : t('paymentToggle.confirm_schedule')}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
