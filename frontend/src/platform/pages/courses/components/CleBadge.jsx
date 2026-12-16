import { Award } from 'lucide-react';

export function CleBadge({ hours, className = '' }) {
  if (!hours) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 ${className}`}
      title={`${hours} CLE (Continuing Legal Education) Credit Hours`}
    >
      <Award size={12} className="text-emerald-600" />
      <span>{hours}h CLE</span>
    </span>
  );
}
