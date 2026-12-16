import clsx from 'clsx';

export function Switch({ checked, onChange, label, className, disabled = false }) {
  return (
    <label className={clsx('inline-flex items-center gap-2 cursor-pointer', className)}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-disabled={disabled}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={clsx(
          'relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-brand-500' : 'bg-ink-300'
        )}
      >
        <span
          className={clsx(
            'inline-block h-4 w-4 rounded-full bg-white transition-transform',
            checked ? 'translate-x-6' : 'translate-x-1'
          )}
        />
      </button>
      {label && <span className="text-sm text-navy-900">{label}</span>}
    </label>
  );
}
