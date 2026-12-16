// src/shared/components/ui/ProgressBar.jsx
export function ProgressBar({ value = 0, max = 100, tone = 'brand', className = '', showLabel = false }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const tones = {
    brand: 'bg-brand-500',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-danger-500',
  };
  return (
    <div className={`w-full ${className}`}>
      <div className="w-full h-2 bg-ink-100 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all ${tones[tone] || tones.brand}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <div className="text-xs text-ink-500 mt-1">{Math.round(pct)}%</div>
      )}
    </div>
  );
}

export default ProgressBar;