// src/shared/components/ui/Accordion.jsx
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function AccordionItem({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-ink-100 last:border-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-ink-50"
        aria-expanded={open}
      >
        <span className="text-sm font-medium text-navy-900">{title}</span>
        <ChevronDown
          size={16}
          className={`text-ink-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="px-4 pb-4 text-sm text-ink-700">{children}</div>
      )}
    </div>
  );
}

export function Accordion({ children, className = '' }) {
  return (
    <div className={`card overflow-hidden ${className}`}>
      {children}
    </div>
  );
}

export default Accordion;