import { Check, XCircle, AlertTriangle } from 'lucide-react';

const STEPS = [
  { key: 'pending',     label: 'Requested' },
  { key: 'confirmed',   label: 'Confirmed' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed',   label: 'Completed' },
];

const STATUS_TO_STEP = {
  pending: 0,
  rescheduled: 0, // A rescheduled appointment goes back to requested
  confirmed: 1,
  in_progress: 2,
  completed: 3,
  cancelled: -1,
  no_show: -1,
};

export function AppointmentStatusTimeline({ status }) {
  const step = STATUS_TO_STEP[status] ?? 0;
  
  if (status === 'cancelled') {
    return (
      <div className="rounded-xl border border-danger-200 bg-danger-50 px-5 py-4 flex items-center gap-4 text-danger-700 shadow-sm">
        <XCircle size={24} className="shrink-0" />
        <div>
          <div className="font-bold">Appointment Cancelled</div>
          <div className="text-sm opacity-90">This session was cancelled and is no longer active.</div>
        </div>
      </div>
    );
  }

  if (status === 'no_show') {
    return (
      <div className="rounded-xl border border-orange-200 bg-orange-50 px-5 py-4 flex items-center gap-4 text-orange-700 shadow-sm">
        <AlertTriangle size={24} className="shrink-0" />
        <div>
          <div className="font-bold">No Show</div>
          <div className="text-sm opacity-90">The time for this appointment passed without the session taking place.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {STEPS.map((s, i) => {
        const done = i <= step;
        const active = i === step;
        return (
          <div key={s.key} className="flex items-center gap-2 flex-1">
            <div className="flex flex-col items-center shrink-0">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                  done ? 'bg-emerald-500 text-white' : 'bg-ink-100 text-ink-500'
                } ${active ? 'ring-4 ring-emerald-100' : ''}`}
              >
                {done ? <Check size={16} /> : i + 1}
              </div>
              <div
                className={`mt-1.5 text-[11px] font-bold uppercase tracking-wide ${
                  done ? 'text-emerald-700' : 'text-ink-500'
                }`}
              >
                {s.label}
              </div>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`flex-1 h-1 rounded-full mt-[-20px] ${
                  i < step ? 'bg-emerald-500' : 'bg-ink-200'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}