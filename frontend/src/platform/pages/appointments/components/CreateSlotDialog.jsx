import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { AlertCircle, CalendarClock } from 'lucide-react';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Select } from '../../../../shared/components/ui/Select';
import { FormField } from '../../../../shared/components/form/FormField';
import { DAYS, APPOINTMENT_TYPES } from '../../../../lib/appointments';
import { useAddSlot, useAvailability } from '../../../../hooks/queries/useAppointmentsQuery';

const initialForm = { 
  day_of_week: 1, 
  start_time: '', 
  end_time: '', 
  slot_duration_min: 30, 
  appointment_type: 'remote' 
};

const toMins = (timeStr) => {
  if (!timeStr) return 0;
  let str = timeStr.toString().trim().toUpperCase();
  const isPM = str.includes('PM');
  const isAM = str.includes('AM');
  str = str.replace(/(AM|PM)/g, '').trim(); 
  const parts = str.split(':');
  let h = parseInt(parts[0], 10) || 0;
  let m = parseInt(parts[1], 10) || 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
};

const formatTime = (timeStr) => {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${m} ${ampm}`;
};

export function CreateSlotDialog({ open, onClose, lawyerId, presetDay }) {
  const [form, setForm] = useState(initialForm);
  const add = useAddSlot(lawyerId);
  const { data: existingSlots = [] } = useAvailability(lawyerId);

  useEffect(() => {
    if (open) {
      setForm({ ...initialForm, day_of_week: presetDay ?? 1 });
    }
  }, [open, presetDay]);

  const newDay = Number(form.day_of_week);
  const dayName = DAYS.find(d => d.value === newDay)?.label;
  
  const newStartMins = toMins(form.start_time);
  const newEndMins = toMins(form.end_time);
  const isValidTimeRange = form.start_time && form.end_time && (newStartMins < newEndMins);

  // Calculate how many slots this rule will generate
  const totalMins = newEndMins - newStartMins;
  const slotDuration = Number(form.slot_duration_min) || 30;
  const generatedSlots = isValidTimeRange ? Math.floor(totalMins / slotDuration) : 0;

  const daySlots = existingSlots.filter(s => Number(s.day_of_week) === newDay);

  const overlappingSlot = isValidTimeRange 
    ? daySlots.find((s) => {
        const existStartMins = toMins(s.start_time);
        const existEndMins = toMins(s.end_time);
        return newStartMins < existEndMins && newEndMins > existStartMins;
      }) 
    : null;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!isValidTimeRange) return toast.error('End time must be strictly after start time');
    if (overlappingSlot) return toast.error('This time overlaps with an existing rule.');

    try {
      await add.mutateAsync({ ...form, day_of_week: newDay, slot_duration_min: slotDuration });
      toast.success('Weekly schedule added'); 
      onClose();
    } catch (err) { 
      toast.error(err?.response?.data?.error?.message || 'Failed to add schedule'); 
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Recurring Weekly Schedule" size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-sm text-ink-500">
          Create a block of time. Clients can book specific {slotDuration}-minute sessions within this block.
        </p>

        {daySlots.length > 0 && (
          <div className="bg-ink-50 p-3 rounded-lg border border-ink-100">
            <div className="text-xs font-semibold text-ink-500 uppercase mb-2 flex items-center gap-1">
              <CalendarClock size={12} /> Existing rules for {dayName}
            </div>
            <div className="flex flex-wrap gap-2">
              {daySlots.map(s => {
                const isOverlap = overlappingSlot?._id === s._id;
                return (
                  <span 
                    key={s._id} 
                    className={`text-xs border px-2 py-1 rounded shadow-sm transition-colors ${
                      isOverlap ? 'bg-red-100 border-red-300 text-red-800 font-bold ring-2 ring-red-200' : 'bg-white border-ink-200 text-navy-900'
                    }`}
                  >
                    {formatTime(s.start_time)} – {formatTime(s.end_time)}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Day of Week">
            <Select value={form.day_of_week} onChange={(e) => setForm({ ...form, day_of_week: e.target.value })} options={DAYS} />
          </FormField>
          <FormField label="Meeting Type">
            <Select value={form.appointment_type} onChange={(e) => setForm({ ...form, appointment_type: e.target.value })} options={APPOINTMENT_TYPES} />
          </FormField>
          <FormField label="Block Start Time">
            <input type="time" className="input w-full" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} required />
          </FormField>
          <FormField label="Block End Time">
            <input type="time" className="input w-full" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} required />
          </FormField>
          <FormField label="Session Duration (min)" className="col-span-2">
            <input type="number" className="input w-full" min="15" step="15" value={form.slot_duration_min} onChange={(e) => setForm({ ...form, slot_duration_min: e.target.value })} />
          </FormField>
        </div>

        {/* LIVE PREVIEW BOX */}
        {isValidTimeRange && !overlappingSlot && (
          <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-emerald-800 text-sm">
            <strong>Preview:</strong> This will create <strong>{generatedSlots} bookable slots</strong> every {dayName} 
            <br/><span className="text-xs opacity-80 mt-1 inline-block">(e.g., {formatTime(form.start_time)} - {formatTime(newStartMins + slotDuration > 1440 ? '23:59' : `${Math.floor((newStartMins + slotDuration)/60)}:${((newStartMins + slotDuration)%60).toString().padStart(2, '0')}`)})</span>
          </div>
        )}

        {overlappingSlot && (
          <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <div>Time Overlap. This collides with your rule ({formatTime(overlappingSlot.start_time)} – {formatTime(overlappingSlot.end_time)}).</div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4 border-t border-ink-200">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={add.isPending || !!overlappingSlot || !isValidTimeRange}>
            {add.isPending ? 'Saving…' : 'Save Weekly Rule'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}