// src/shared/components/ui/Tabs.jsx

/**
 * Horizontal tab switcher.
 *
 * Props:
 *   tabs     — [{ key, label, icon? }]
 *   active   — currently selected key
 *   onChange — (key) => void
 *   variant  — 'underline' (default) | 'pills'
 *   className — extra classes on the wrapper
 */
export function Tabs({ tabs = [], active, onChange, variant = 'underline', className = '' }) {
  if (!tabs.length) return null;

  if (variant === 'pills') {
    return (
      <div className={`inline-flex gap-1 p-1 bg-ink-100 rounded-lg ${className}`} role="tablist">
        {tabs.map((t) => {
          const isActive = t.key === active;
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange?.(t.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition ${
                isActive
                  ? 'bg-white text-navy-900 shadow-sm font-medium'
                  : 'text-ink-600 hover:text-navy-900'
              }`}
            >
              {Icon && <Icon size={14} />}
              {t.label}
            </button>
          );
        })}
      </div>
    );
  }

  // underline (default)
  return (
    <div className={`border-b border-ink-200 ${className}`} role="tablist">
      <div className="flex gap-4">
        {tabs.map((t) => {
          const isActive = t.key === active;
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange?.(t.key)}
              className={`inline-flex items-center gap-1.5 py-2 px-1 text-sm border-b-2 transition ${
                isActive
                  ? 'border-brand-600 text-brand-700 font-medium'
                  : 'border-transparent text-ink-500 hover:text-navy-900'
              }`}
            >
              {Icon && <Icon size={14} />}
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default Tabs;