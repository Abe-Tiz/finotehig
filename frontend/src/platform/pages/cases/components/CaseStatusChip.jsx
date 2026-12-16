// src/platform/pages/cases/components/CaseStatusChip.jsx

const TONES = {
  open:        'bg-brand-50   text-brand-700   border-brand-200',
  in_progress: 'bg-info-50    text-info-700    border-info-200',
  on_hold:     'bg-warning-50 text-warning-700 border-warning-200',
  closed:      'bg-success-50 text-success-700 border-success-200',
  archived:    'bg-ink-100    text-ink-600     border-ink-200',
};

export function CaseStatusChip({ status }) {
  const key = (status || 'open').toLowerCase();
  const cls = TONES[key] || TONES.archived;
  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium text-[11px] px-2 py-0.5 capitalize ${cls}`}
    >
      {key.replace('_', ' ')}
    </span>
  );
}