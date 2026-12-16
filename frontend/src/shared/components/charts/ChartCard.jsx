export function ChartCard({ title, subtitle, action, children, className = '' }) {
  return (
    <div className={`card ${className}`}>
      <div className="card-header flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-navy-900">{title}</h3>
          {subtitle && <p className="text-xs text-ink-500 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="card-body">
        {children}
      </div>
    </div>
  );
}