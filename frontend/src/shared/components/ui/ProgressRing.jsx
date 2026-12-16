// src/shared/components/ui/ProgressRing.jsx
export function ProgressRing({
  percent = 0,
  size = 56,
  stroke = 6,
  className = '',
  label = null,
}) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  const tone =
    pct >= 100 ? 'stroke-emerald-500' :
    pct >= 60  ? 'stroke-brand-500' :
    pct > 0    ? 'stroke-amber-500' :
                 'stroke-ink-300';

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          className="stroke-ink-100" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          className={`${tone} transition-all`} strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={offset} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-semibold text-navy-900">{pct}%</span>
        {label && <span className="text-[9px] uppercase text-ink-500">{label}</span>}
      </div>
    </div>
  );
}