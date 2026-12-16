// src/shared/components/ui/Chip.jsx

/**
 * Small pill used for statuses, tags, and labels.
 *
 * Props:
 *   tone      — visual style: progress | hold | closed | archived | danger | brand
 *   size      — 'sm' (default) | 'md'
 *   className — extra classes
 *   children  — label content
 */
const TONES = {
  progress: 'bg-brand-50 text-brand-700 border-brand-200',
  hold:     'bg-warning-50 text-warning-700 border-warning-200',
  closed:   'bg-success-50 text-success-700 border-success-200',
  archived: 'bg-ink-100 text-ink-600 border-ink-200',
  danger:   'bg-danger-50 text-danger-700 border-danger-200',
  brand:    'bg-brand-50 text-brand-700 border-brand-200',
};

const SIZES = {
  sm: 'text-[11px] px-2 py-0.5',
  md: 'text-xs px-2.5 py-1',
};

export function Chip({ tone = 'archived', size = 'sm', className = '', children }) {
  const toneCls = TONES[tone] || TONES.archived;
  const sizeCls = SIZES[size] || SIZES.sm;
  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium ${toneCls} ${sizeCls} ${className}`}
    >
      {children}
    </span>
  );
}

export default Chip;