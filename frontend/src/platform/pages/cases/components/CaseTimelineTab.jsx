// src/platform/pages/cases/components/CaseTimelineTab.jsx
import { useMemo } from 'react';
import {
  FileText,
  RefreshCw,
  Plus,
  User,
  CheckCircle2,
  XCircle,
  Clock,
  FileUp,
  MessageSquare,
  Calendar,
  Wallet,
  Archive,
  Circle,
} from 'lucide-react';

import { useCaseTimeline } from '../../../../hooks/queries/useCasesQuery';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../../shared/components/ui/EmptyState';

/* ──────────────────────────────────────────────
 * Event type mapping
 * ────────────────────────────────────────────── */
const EVENT_STYLE = {
  status_change: {
    icon: RefreshCw,
    tone: 'brand',
    label: 'Status changed',
  },
  note_added: {
    icon: FileText,
    tone: 'info',
    label: 'Note added',
  },
  note_updated: {
    icon: FileText,
    tone: 'info',
    label: 'Note updated',
  },
  note_deleted: {
    icon: XCircle,
    tone: 'danger',
    label: 'Note deleted',
  },
  document_uploaded: {
    icon: FileUp,
    tone: 'info',
    label: 'Document uploaded',
  },
  appointment_created: {
    icon: Calendar,
    tone: 'brand',
    label: 'Appointment scheduled',
  },
  appointment_completed: {
    icon: CheckCircle2,
    tone: 'success',
    label: 'Appointment completed',
  },
  appointment_cancelled: {
    icon: XCircle,
    tone: 'danger',
    label: 'Appointment cancelled',
  },
  consultation_created: {
    icon: MessageSquare,
    tone: 'brand',
    label: 'Consultation requested',
  },
  consultation_completed: {
    icon: CheckCircle2,
    tone: 'success',
    label: 'Consultation completed',
  },
  invoice_created: {
    icon: Wallet,
    tone: 'warning',
    label: 'Invoice created',
  },
  invoice_paid: {
    icon: CheckCircle2,
    tone: 'success',
    label: 'Invoice paid',
  },
  case_created: {
    icon: Plus,
    tone: 'brand',
    label: 'Case opened',
  },
  case_closed: {
    icon: CheckCircle2,
    tone: 'success',
    label: 'Case closed',
  },
  case_archived: {
    icon: Archive,
    tone: 'archived',
    label: 'Case archived',
  },
  case_updated: {
    icon: RefreshCw,
    tone: 'brand',
    label: 'Case updated',
  },
};

const FALLBACK_STYLE = {
  icon: Circle,
  tone: 'archived',
  label: 'Event',
};

/* ──────────────────────────────────────────────
 * Tone → Tailwind classes
 * ────────────────────────────────────────────── */
const TONE_CLASSES = {
  brand:    { bg: 'bg-brand-500',   ring: 'ring-brand-100',   text: 'text-brand-700' },
  success:  { bg: 'bg-success-500', ring: 'ring-success-100', text: 'text-success-700' },
  warning:  { bg: 'bg-warning-500', ring: 'ring-warning-100', text: 'text-warning-700' },
  info:     { bg: 'bg-info-500',    ring: 'ring-info-100',    text: 'text-info-700' },
  danger:   { bg: 'bg-danger-500',  ring: 'ring-danger-100',  text: 'text-danger-700' },
  archived: { bg: 'bg-ink-400',     ring: 'ring-ink-100',     text: 'text-ink-600' },
};

/* ──────────────────────────────────────────────
 * Date helpers
 * ────────────────────────────────────────────── */
function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function dayKey(d) {
  return startOfDay(d).toISOString();
}

function formatDayHeading(dateStr) {
  const d = new Date(dateStr);
  const today = startOfDay(new Date());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const dd = startOfDay(d);

  if (dd.getTime() === today.getTime()) return 'Today';
  if (dd.getTime() === yesterday.getTime()) return 'Yesterday';

  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

function formatTime(dateStr) {
  return new Date(dateStr).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelative(dateStr) {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = Math.floor((now - then) / 1000);

  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return null; // older than a week — just show absolute date
}

function initials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

/* ──────────────────────────────────────────────
 * Main component
 * ────────────────────────────────────────────── */
export function CaseTimelineTab({ caseId }) {
  const { data, isLoading, isError, error } = useCaseTimeline(caseId);

  const items = data?.items ?? [];

  /* Group events by day, sorted newest first */
  const grouped = useMemo(() => {
    const sorted = [...items].sort((a, b) => {
      const ta = new Date(a.at || a.created_at || 0).getTime();
      const tb = new Date(b.at || b.created_at || 0).getTime();
      return tb - ta;
    });

    const map = new Map();
    for (const ev of sorted) {
      const when = ev.at || ev.created_at;
      if (!when) continue;
      const key = dayKey(when);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    }
    return Array.from(map.entries()).map(([key, events]) => ({
      key,
      heading: formatDayHeading(key),
      events,
    }));
  }, [items]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-sm text-danger-600">
        Could not load timeline ({error?.response?.status || 'network error'}).
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title="No activity yet"
        description="Case events, notes, and status changes will appear here."
      />
    );
  }

  return (
    <div className="space-y-8">
      {grouped.map(({ key, heading, events }) => (
        <section key={key}>
          {/* Day heading */}
          <div className="flex items-center gap-3 mb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              {heading}
            </h3>
            <div className="flex-1 h-px bg-ink-200" />
          </div>

          {/* Events for this day */}
          <ol className="relative">
            {/* Vertical connector line */}
            <div
              className="absolute left-[15px] top-2 bottom-2 w-px bg-ink-200"
              aria-hidden="true"
            />

            {events.map((ev, i) => (
              <TimelineEvent
                key={ev._id || ev.id || i}
                event={ev}
                isLast={i === events.length - 1}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/* ──────────────────────────────────────────────
 * Single event row
 * ────────────────────────────────────────────── */
function TimelineEvent({ event, isLast }) {
  const type = event.event_type || event.action || 'event';
  const style = EVENT_STYLE[type] || FALLBACK_STYLE;
  const tones = TONE_CLASSES[style.tone] || TONE_CLASSES.archived;

  const Icon = style.icon;
  const when = event.at || event.created_at;
  const relative = when ? formatRelative(when) : null;
  const actor = event.actor_name || event.actor_email;

  return (
    <li className={`relative flex gap-4 ${isLast ? '' : 'pb-5'}`}>
      {/* Icon node */}
      <div
        className={`relative z-10 shrink-0 w-8 h-8 rounded-full ${tones.bg} ring-4 ${tones.ring} flex items-center justify-center`}
      >
        <Icon size={14} className="text-white" strokeWidth={2.5} />
      </div>

      {/* Body */}
      <div className="flex-1 min-w-0 -mt-0.5">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div className="text-sm font-medium text-navy-900">
            {event.title || style.label}
          </div>
          <div className="text-xs text-ink-500 shrink-0">
            {when && formatTime(when)}
            {relative && (
              <span className="text-ink-500 ml-2">· {relative}</span>
            )}
          </div>
        </div>

        {/* Detail line */}
        {event.detail && (
          <p className="text-sm text-ink-700 mt-1 whitespace-pre-wrap">
            {event.detail}
          </p>
        )}

        {/* Status transition — "open → in_progress" */}
        {type === 'status_change' && event.from && event.to && (
          <div className="mt-1 flex items-center gap-2 text-xs">
            <span className="chip chip-archived capitalize">
              {event.from.replace('_', ' ')}
            </span>
            <span className="text-ink-500">→</span>
            <span className="chip chip-progress capitalize">
              {event.to.replace('_', ' ')}
            </span>
          </div>
        )}

        {/* Actor */}
        {actor && (
          <div className="mt-2 flex items-center gap-2 text-xs text-ink-500">
            <span
              className="w-5 h-5 rounded-full bg-navy-100 text-navy-700 flex items-center justify-center text-[9px] font-semibold"
              title={actor}
            >
              {initials(actor)}
            </span>
            <span className="truncate">{actor}</span>
          </div>
        )}
      </div>
    </li>
  );
}