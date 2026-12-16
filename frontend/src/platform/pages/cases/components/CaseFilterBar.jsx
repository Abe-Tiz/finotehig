// src/platform/pages/cases/components/CaseFilterBar.jsx
import { Search } from 'lucide-react';
import { Input } from '../../../../shared/components/ui/Input';
import { Select } from '../../../../shared/components/ui/Select';

const STATUSES = [
  { value: '',            label: 'All statuses' },
  { value: 'open',        label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'on_hold',     label: 'On hold' },
  { value: 'closed',      label: 'Closed' },
  { value: 'archived',    label: 'Archived' },
];

export function CaseFilterBar({ filters, onChange }) {
  const set = (k, v) => onChange({ ...filters, [k]: v, page: 1 });

  return (
    <div className="card card-body flex flex-wrap gap-3">
      <div className="relative flex-1 min-w-[220px]">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500 pointer-events-none"
        />
        <Input
          className="pl-8"
          placeholder="Search cases by title or client…"
          value={filters.q || ''}
          onChange={(e) => set('q', e.target.value)}
        />
      </div>

      <Select
        className="w-48"
        value={filters.status || ''}
        onChange={(e) => set('status', e.target.value)}
        options={STATUSES}
      />
    </div>
  );
}