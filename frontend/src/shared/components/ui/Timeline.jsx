// src/shared/components/ui/Timeline.jsx
export function Timeline({ items = [], className = '' }) {
  return (
    <ol className={`relative border-l border-ink-200 ml-3 ${className}`}>
      {items.map((it, i) => (
        <li key={it.id ?? i} className="mb-5 ml-5">
          <span className={`absolute -left-[7px] mt-1 w-3 h-3 rounded-full ${it.tone === 'danger' ? 'bg-danger-500' : it.tone === 'success' ? 'bg-emerald-500' : 'bg-brand-500'}`} />
          <div className="text-sm font-medium text-navy-900">{it.title}</div>
          {it.at && (
            <div className="text-xs text-ink-500">
              {new Date(it.at).toLocaleString()}
            </div>
          )}
          {it.description && (
            <div className="text-sm text-ink-700 mt-1">{it.description}</div>
          )}
        </li>
      ))}
    </ol>
  );
}

export default Timeline;