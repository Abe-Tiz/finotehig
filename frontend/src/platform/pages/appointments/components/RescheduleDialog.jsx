import { useState } from 'react';
import toast from 'react-hot-toast';
import { Dialog } from '../../../../shared/components/ui/Dialog';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { FormField } from '../../../../shared/components/form/FormField';
import { useRescheduleAppointment } from '../../../../hooks/queries/useAppointmentsQuery';

export function RescheduleDialog({ open, onClose, appointment }) {
  const reschedule = useRescheduleAppointment();
  const [when, setWhen] = useState(appointment?.scheduled_start?.slice(0, 16) || '');

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!appointment || !when) return;
    try {
      await reschedule.mutateAsync({
        id: appointment.id || appointment._id,
        body: { scheduled_start: new Date(when).toISOString() },
      });
      toast.success('Rescheduled');
      onClose?.();
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Failed to reschedule');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Reschedule appointment">
      <form onSubmit={onSubmit} className="space-y-4">
        <FormField label="New date & time" htmlFor="scheduled_start">
          <Input
            id="scheduled_start"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            required
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={reschedule.isPending}>
            {reschedule.isPending ? 'Saving…' : 'Reschedule'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}