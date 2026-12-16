// src/shared/components/ui/Dropdown.jsx
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function Dropdown({ trigger, items = [], align = 'right', className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1">
        {trigger}
      </button>
      {open && (
        <div
          className={`absolute mt-2 z-40 min-w-[180px] bg-white border border-ink-200 rounded-lg shadow-popover py-1 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((it, i) => (
            it.separator ? (
              <div key={i} className="my-1 border-t border-ink-100" />
            ) : (
              <button
                key={i}
                type="button"
                onClick={() => { setOpen(false); it.onClick?.(); }}
                disabled={it.disabled}
                className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-ink-100 disabled:opacity-50 ${
                  it.danger ? 'text-danger-600' : 'text-ink-700'
                }`}
              >
                {it.icon}
                {it.label}
              </button>
            )
          ))}
        </div>
      )}
    </div>
  );
}

export default Dropdown;