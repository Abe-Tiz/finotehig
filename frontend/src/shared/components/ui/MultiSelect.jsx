// src/shared/components/ui/MultiSelect.jsx
import { useEffect, useRef, useState } from 'react';
import { X, ChevronDown } from 'lucide-react';

export function MultiSelect({
  value = [],
  onChange,
  options = [],
  placeholder = 'Select…',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const toggle = (v) => {
    onChange?.(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="input w-full text-left flex items-center justify-between gap-2"
      >
        <span className="flex flex-wrap gap-1 min-w-0">
          {value.length === 0 ? (
            <span className="text-ink-500">{placeholder}</span>
          ) : (
            value.map((v) => {
              const o = options.find((x) => x.value === v);
              return (
                <span key={v} className="inline-flex items-center gap-1 text-xs bg-brand-50 text-brand-700 px-1.5 py-0.5 rounded">
                  {o?.label ?? v}
                  <X size={10} onClick={(e) => { e.stopPropagation(); toggle(v); }} className="cursor-pointer" />
                </span>
              );
            })
          )}
        </span>
        <ChevronDown size={14} className="text-ink-500 shrink-0" />
      </button>
      {open && (
        <div className="absolute z-40 mt-1 w-full bg-white border border-ink-200 rounded-md shadow-popover max-h-64 overflow-auto">
          {options.map((o) => (
            <label key={o.value} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-ink-50 cursor-pointer">
              <input
                type="checkbox"
                checked={value.includes(o.value)}
                onChange={() => toggle(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export default MultiSelect;