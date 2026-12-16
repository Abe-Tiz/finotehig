import dayjs from 'dayjs';
import { Clock, Video, MapPin, CalendarX2 } from 'lucide-react';
import { EmptyState } from '../../../../shared/components/ui/EmptyState';

export function SlotPicker({ slots, selectedKey, onSelect, bookedSlots = [] }) {
  if (!slots.length) {
    return (
      <EmptyState
        icon={CalendarX2}
        title="No open times"
        description="This lawyer has no available times in the next 30 days."
      />
    );
  }

  // Group slots by date
  const grouped = slots.reduce((acc, slot) => {
    const dateStr = dayjs(slot.start).format('YYYY-MM-DD');
    if (!acc[dateStr]) acc[dateStr] = [];
    acc[dateStr].push(slot);
    return acc;
  }, {});

  const isBooked = (slot) => {
    const slotStart = dayjs(slot.start);
    const slotEnd = slotStart.add(slot.duration_min, 'minute');
    
    return bookedSlots.some((b) => {
      // ★ FIX: Only block slots if the appointment is ACTIVE.
      // If it's completed, cancelled, or no_show, the slot is free again.
      const ACTIVE_STATUSES = ['pending', 'confirmed', 'rescheduled', 'in_progress'];
      if (!ACTIVE_STATUSES.includes(b.status)) return false;

      const bStart = dayjs(b.scheduled_start);
      const bEnd = dayjs(b.scheduled_end);
      
      // Overlap logic: (StartA < EndB) AND (EndA > StartB)
      return slotStart.isBefore(bEnd) && slotEnd.isAfter(bStart);
    });
  };

  return (
    <div className="space-y-8">
      {Object.entries(grouped).map(([dateStr, daySlots]) => (
        <div key={dateStr} className="space-y-3">
          {/* Clear Date Header */}
          <div className="flex items-center gap-3 border-b border-ink-100 pb-2">
            <h3 className="text-base font-bold text-navy-900">
              {dayjs(dateStr).format('dddd, MMMM D')}
            </h3>
            <span className="text-xs text-ink-500 font-medium bg-ink-50 px-2.5 py-0.5 rounded-full">
              {daySlots.length} slots
            </span>
          </div>

          {/* Time Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {daySlots.map((s) => {
              const end = dayjs(s.start).add(s.duration_min, 'minute');
              const timeLabel = `${dayjs(s.start).format('h:mm A')} - ${end.format('h:mm A')}`;
              const active = selectedKey === s.key;
              const taken = isBooked(s);

              return (
                <button
                  key={s.key}
                  type="button"
                  disabled={taken}
                  onClick={() => onSelect(s)}
                  className={`flex flex-col items-center justify-center py-3 px-2 rounded-xl border transition-all ${
                    taken
                      ? 'bg-ink-50 border-ink-100 opacity-50 cursor-not-allowed'
                      : active
                      ? 'bg-brand-500 border-brand-500 text-white shadow-md ring-2 ring-brand-200'
                      : 'bg-white border-ink-200 text-navy-900 hover:border-brand-500 hover:shadow-md'
                  }`}
                >
                  <span className={`text-sm font-bold ${taken ? 'text-ink-500 line-through' : active ? 'text-white' : 'text-navy-900'}`}>
                    {timeLabel}
                  </span>
                  <span className={`text-[10px] uppercase font-bold tracking-wide mt-1 flex items-center gap-1 ${active ? 'text-brand-100' : taken ? 'text-red-500' : 'text-ink-500'}`}>
                    {taken ? 'Already Booked' : s.appointment_type?.replace('_', ' ')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}