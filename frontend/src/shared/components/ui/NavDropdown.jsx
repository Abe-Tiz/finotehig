// src/shared/components/ui/NavDropdown.jsx
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function NavDropdown({ label, items = [], className = '' }) {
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
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 px-3 py-2 text-sm text-ink-700 hover:text-brand-700"
      >
        {label}
        <ChevronDown size={14} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
      </button>
      {open && (
        <div className="absolute left-0 mt-1 min-w-[200px] bg-white border border-ink-200 rounded-lg shadow-popover py-1 z-40">
          {items.map((it, i) => (
            it.separator ? (
              <div key={i} className="my-1 border-t border-ink-100" />
            ) : (
              <a
                key={i}
                href={it.href || '#'}
                onClick={() => { setOpen(false); it.onClick?.(); }}
                className="block px-3 py-2 text-sm text-ink-700 hover:bg-ink-100"
              >
                {it.label}
              </a>
            )
          ))}
        </div>
      )}
    </div>
  );
}

export default NavDropdown;