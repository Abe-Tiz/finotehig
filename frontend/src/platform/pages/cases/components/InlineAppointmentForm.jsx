import { useEffect, useState } from 'react';
import { AlertTriangle, Clock, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

import { Input } from '../../../../shared/components/ui/Input';
import { Select } from '../../../../shared/components/ui/Select';
import { useDebounce } from '../../../../hooks/useDebounce';
import { api } from '../../../../api/client';

const TYPES = [
  { value: 'in_person', label: 'In person' },
  { value: 'remote',    label: 'Remote' },
  { value: 'hybrid',    label: 'Hybrid' },
];

/**
 * Inline appointment form for case creation.
 *
 * The API doc does NOT define a `/appointments/check-conflict` endpoint.
 * This form relies on the server's `409 conflict` at submit time, plus a
 * local "day view" that lists the lawyer's existing appointments so they
 * can pick a free slot by sight.
 */
export function InlineAppointmentForm({ value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });

  // Fetch the lawyer's appointments for the selected date so the user
  // can see what's already booked.
  const dateOnly = value.scheduled_start
    ? value.scheduled_start.slice(0, 10)
    : '';

  const [dayAppts, setDayAppts] = useState([]);
  const [loadingDay, setLoadingDay] = useState(false);

  useEffect(() => {
    if (!dateOnly) {
      setDayAppts([]);
      return;
    }
    let cancelled = false;
    setLoadingDay(true);

    // Use the existing /appointments endpoint with a date filter
    api.get('/appointments', {
      params: { date: dateOnly, page: 1, page_size: 50 },
    })
      .then((res) => {
        if (cancelled) return;
        const items = res?.data?.data ?? res?.data?.data?.items ?? [];
        setDayAppts(items);
      })
      .catch(() => {
        if (cancelled) return;
        setDayAppts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDay(false);
      });

    return () => { cancelled = true; };
  }, [dateOnly]);

  // Local conflict detection against the fetched day list
  const localConflict = (() => {
    if (!value.scheduled_start || !dayAppts.length) return null;
    const newStart = new Date(value.scheduled_start).getTime();
    const newEnd = newStart + (Number(value.duration_min) || 30) * 60_000;

    for (const a of dayAppts) {
      const aStart = new Date(a.scheduled_start).getTime();
      const aEnd = aStart + (a.duration_min || 30) * 60_000;
      if (newStart < aEnd && aStart < newEnd) {
        return a;
      }
    }
    return null;
  })();

  // Pass the local conflict up so the parent can disable submit
  useEffect(() => {
    onChange({ ...value, _hasConflict: Boolean(localConflict) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localConflict?.id]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Starts at</label>
          <Input
            type="datetime-local"
            value={value.scheduled_start || ''}
            onChange={(e) => set('scheduled_start', e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Duration (minutes)</label>
          <Input
            type="number"
            min="15"
            step="15"
            value={value.duration_min || 30}
            onChange={(e) => set('duration_min', Number(e.target.value))}
          />
        </div>
        <div>
          <label className="label">Mode</label>
          <Select
            value={value.appointment_type || 'in_person'}
            onChange={(e) => set('appointment_type', e.target.value)}
            options={TYPES}
          />
        </div>
        <div>
          <label className="label">Meeting link (optional)</label>
          <Input
            value={value.meeting_link || ''}
            onChange={(e) => set('meeting_link', e.target.value)}
            placeholder="https://meet…"
          />
        </div>
      </div>

      {/* Conflict status */}
      {value.scheduled_start && (
        <div
          className={`rounded-md p-3 text-sm flex items-start gap-2 ${
            loadingDay
              ? 'bg-ink-50 text-ink-600'
              : localConflict
              ? 'bg-danger-50 text-danger-700 border border-danger-200'
              : 'bg-success-50 text-success-700 border border-success-200'
          }`}
        >
          {loadingDay ? (
            <>
              <Clock size={14} className="mt-0.5 shrink-0" />
              <span>Checking your schedule…</span>
            </>
          ) : localConflict ? (
            <>
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <div>
                <div className="font-medium">
                  Overlaps an existing appointment at{' '}
                  {new Date(localConflict.scheduled_start).toLocaleTimeString()}.
                </div>
                <div className="text-xs mt-1">Pick a different time.</div>
              </div>
            </>
          ) : (
            <>
              <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
              <span>No overlap with your existing appointments.</span>
            </>
          )}
        </div>
      )}

      {/* Day's appointments */}
      {dateOnly && (
        <div className="border border-ink-200 rounded-md">
          <div className="px-3 py-2 border-b border-ink-200 bg-ink-50 text-xs uppercase tracking-wider text-ink-500">
            Existing appointments on{' '}
            {new Date(dateOnly).toLocaleDateString(undefined, {
              weekday: 'long', month: 'short', day: 'numeric',
            })}
          </div>
          {loadingDay ? (
            <div className="p-3 text-sm text-ink-500">Loading…</div>
          ) : dayAppts.length === 0 ? (
            <div className="p-3 text-sm text-ink-500">Free all day.</div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {dayAppts.map((a) => (
                <li key={a.id || a._id} className="px-3 py-2 text-sm flex justify-between">
                  <span className="text-navy-900">
                    {new Date(a.scheduled_start).toLocaleTimeString([], {
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                  <span className="text-ink-500">
                    {a.duration_min || 30} min · {a.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}