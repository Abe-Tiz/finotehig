// src/lib/appointments.js

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export const APPOINTMENT_TYPES = [
  { value: 'remote',    label: 'Remote' },
  { value: 'in_person', label: 'In-person' },
  { value: 'hybrid',    label: 'Hybrid' },
];


export const STATUS_OPTIONS = [
  { value: '',            label: 'All statuses' },
  { value: 'pending',     label: 'Pending' },
  { value: 'confirmed',   label: 'Confirmed' },
  { value: 'completed',   label: 'Completed' },
  { value: 'cancelled',   label: 'Cancelled' },
];

export const STATUS_TONE = {
  pending:     'warning',
  confirmed:   'info',
  rescheduled: 'info',
  completed:   'success',
  cancelled:   'danger',
  no_show:     'danger',
};

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short',
    year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function expandSlots(availability, daysAhead = 30) {
  if (!Array.isArray(availability)) return [];

  const out = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const now = Date.now();

  for (let i = 0; i < daysAhead; i++) {
    const day = new Date(today);
    day.setDate(today.getDate() + i);
    const dow = day.getDay(); // 0 = Sunday, 1 = Monday

    for (const slot of availability) {
      // ★ CRITICAL: MongoDB NumberInt cast
      if (Number(slot.day_of_week) !== dow) continue;

      const [sh, sm] = String(slot.start_time).split(':').map(Number);
      const [eh, em] = String(slot.end_time).split(':').map(Number);
      
      const start = new Date(day);
      start.setHours(sh, sm, 0, 0);
      const end = new Date(day);
      end.setHours(eh, em, 0, 0);

      const dur = Number(slot.slot_duration_min) || 30;
      for (let t = start.getTime(); t + dur * 60000 <= end.getTime(); t += dur * 60000) {
        if (t < now) continue;
        out.push({
          key: `${slot._id || slot.id}-${t}`,
          start: new Date(t),
          duration_min: dur,
          appointment_type: slot.appointment_type,
        });
      }
    }
  }
  return out;
}

export function splitByTime(items = []) {
  const now = Date.now();
  const upcoming = [];
  const past = [];
  for (const a of items) {
    const t = new Date(a.scheduled_start).getTime();
    if (t >= now) upcoming.push(a);
    else past.push(a);
  }
  upcoming.sort((a, b) => new Date(a.scheduled_start) - new Date(b.scheduled_start));
  past.sort((a, b) => new Date(b.scheduled_start) - new Date(a.scheduled_start));
  return { upcoming, past };
}