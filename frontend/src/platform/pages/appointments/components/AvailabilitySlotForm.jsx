import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Select } from '../../../../shared/components/ui/Select';
import { FormField } from '../../../../shared/components/form/FormField';
import { DAYS, APPOINTMENT_TYPES } from '../../../../lib/appointments';
import { useAddSlot } from '../../../../hooks/queries/useAppointmentsQuery';

const initialForm = {
  day_of_week: 1,
  start_time: '09:00',
  end_time: '12:00',
  slot_duration_min: 30,
  appointment_type: 'remote',
};

export function AvailabilitySlotForm({ lawyerId, onSuccess }) {
  const [form, setForm] = useState(initialForm);
  const add = useAddSlot(lawyerId);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.start_time >= form.end_time) {
      toast.error('End time must be after start time');
      return;
    }
    try {
      await add.mutateAsync({
        day_of_week: Number(form.day_of_week),
        start_time: form.start_time,
        end_time: form.end_time,
        slot_duration_min: Number(form.slot_duration_min),
        appointment_type: form.appointment_type,
      });
      toast.success('Slot added successfully');
      setForm(initialForm);
      onSuccess?.();
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Failed to add slot');
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Day of week" htmlFor="day_of_week">
          <Select
            id="day_of_week"
            value={form.day_of_week}
            onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}
            options={DAYS}
          />
        </FormField>

        <FormField label="Appointment type" htmlFor="appointment_type">
          <Select
            id="appointment_type"
            value={form.appointment_type}
            onChange={(e) => setForm({ ...form, appointment_type: e.target.value })}
            options={APPOINTMENT_TYPES}
          />
        </FormField>

        <FormField label="Start time" htmlFor="start_time">
          <Input
            id="start_time"
            type="time"
            value={form.start_time}
            onChange={(e) => setForm({ ...form, start_time: e.target.value })}
            required
          />
        </FormField>

        <FormField label="End time" htmlFor="end_time">
          <Input
            id="end_time"
            type="time"
            value={form.end_time}
            onChange={(e) => setForm({ ...form, end_time: e.target.value })}
            required
          />
        </FormField>

        <FormField label="Slot duration (minutes)" htmlFor="slot_duration_min" className="sm:col-span-2">
          <Input
            id="slot_duration_min"
            type="number"
            min="15"
            step="15"
            value={form.slot_duration_min}
            onChange={(e) => setForm({ ...form, slot_duration_min: e.target.value })}
          />
        </FormField>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-ink-100">
        <Button type="button" variant="ghost" onClick={onSuccess}>
          Cancel
        </Button>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending ? 'Adding…' : 'Add slot'}
        </Button>
      </div>
    </form>
  );
}