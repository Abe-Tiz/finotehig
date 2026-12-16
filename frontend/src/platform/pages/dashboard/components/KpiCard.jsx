import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export function KpiCard({ icon: Icon, label, value, delta, tone = 'brand' }) {
  const toneBg = {
    brand:   'bg-brand-50 text-brand-700',
    success: 'bg-accent-50 text-accent-700',
    warning: 'bg-brand-50 text-brand-800',
    danger:  'bg-navy-50 text-navy-700',
    info:    'bg-accent-50 text-accent-800',
    navy:    'bg-navy-50 text-navy-800',
  }[tone] || 'bg-brand-50 text-brand-700';

  const positive = delta != null && delta >= 0;

  return (
    <div className="card card-body">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <div className="text-xs text-ink-500 uppercase tracking-wide">{label}</div>
          <div className="text-2xl font-bold text-navy-900 mt-1 truncate">{value ?? '—'}</div>
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${toneBg}`}>
            <Icon size={18} />
          </div>
        )}
      </div>
      {delta != null && (
        <div className={`text-xs mt-2 inline-flex items-center gap-1 ${positive ? 'text-accent-700' : 'text-navy-700'}`}>
          {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {Math.abs(delta).toFixed(1)}% vs last month
        </div>
      )}
    </div>
  );
}