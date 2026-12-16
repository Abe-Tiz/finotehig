// src/platform/pages/appointments/components/AppointmentCard.jsx
import { Link } from 'react-router-dom';
import {
  Clock, Video, MapPin, User as UserIcon, MoreVertical, Calendar,
} from 'lucide-react';
import { Badge } from '../../../../shared/components/ui/Badge';
import { STATUS_TONE, formatDate } from '../../../../lib/appointments';

const MODE_ICON = { remote: Video, in_person: MapPin, hybrid: MapPin };

function initials(name = '') {
  return (
    name.split(' ').filter(Boolean).slice(0, 2)
      .map((s) => s[0]?.toUpperCase()).join('') || '?'
  );
}

function timeLabel(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function AppointmentCard({ appointment: a, role = 'customer', onClick }) {
  const id = a.id || a._id;
  const counterpart = role === 'lawyer'
    ? (a.customer_name || 'Customer')
    : (a.lawyer_name || 'Lawyer');
  const ModeIcon = MODE_ICON[a.appointment_type] || MapPin;
  const isPast = new Date(a.scheduled_start).getTime() < Date.now();

  const inner = (
    <div
      className={`group flex gap-3 p-3 rounded-lg border bg-white transition-all ${
        onClick ? 'cursor-pointer hover:border-brand-300 hover:shadow-sm' : ''
      } border-ink-200 ${isPast ? 'opacity-70' : ''}`}
    >
      {/* Left avatar */}
      <div className="w-10 h-10 shrink-0 rounded-full bg-brand-500 text-white flex items-center justify-center text-xs font-semibold">
        {initials(counterpart)}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-navy-900 text-sm">{counterpart}</span>
          <Badge tone={STATUS_TONE[a.status] || 'default'}>
            {a.status?.replace('_', ' ')}
          </Badge>
          {a.pilot_mode && <Badge tone="info">Free</Badge>}
          {a.extension_request?.status === 'pending' && (
            <Badge tone="warning">Extension</Badge>
          )}
        </div>

        <div className="mt-1 flex items-center gap-3 text-xs text-ink-500 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <Calendar size={12} /> {formatDate(a.scheduled_start)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={12} /> {timeLabel(a.scheduled_start)} · {a.duration_min} min
          </span>
          <span className="inline-flex items-center gap-1 capitalize">
            <ModeIcon size={12} /> {a.appointment_type?.replace('_', ' ')}
          </span>
        </div>

        {a.reason && (
          <div className="mt-1.5 text-xs text-ink-500 line-clamp-1" title={a.reason}>
            “{a.reason}”
          </div>
        )}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={() => onClick(id)} className="w-full text-left">
        {inner}
      </button>
    );
  }

  return (
    <Link to={`/app/appointments/${id}`} className="block">
      {inner}
    </Link>
  );
}