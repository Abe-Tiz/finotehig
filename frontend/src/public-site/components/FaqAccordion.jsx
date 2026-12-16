import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function FaqAccordion({ items = [] }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="divide-y divide-ink-200 border border-ink-200 rounded-lg overflow-hidden bg-white">
      {items.map((it, idx) => {
        const isOpen = open === idx;
        return (
          <div key={it.q}>
            <button onClick={() => setOpen(isOpen ? null : idx)}
              className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-ink-50">
              <span className="font-medium text-navy-900">{it.q}</span>
              <ChevronDown size={18} className={`text-ink-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="px-5 pb-4 text-sm text-ink-600 leading-relaxed">{it.a}</div>}
          </div>
        );
      })}
    </div>
  );
}