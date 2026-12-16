import { Check } from 'lucide-react';

export function RequirementsList({ items = [] }) {
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-ink-600">
          <Check size={18} className="shrink-0 mt-0.5 text-success-600" />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}