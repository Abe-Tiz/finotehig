// src/platform/pages/cases/components/CustomerPicker.jsx
import { useState, useMemo } from 'react';
import { Search, User, UserPlus, Check } from 'lucide-react';
import { useLawyerCustomers } from '../../../../hooks/queries/useUsersQuery';
import { useDebounce } from '../../../../hooks/useDebounce';
import { Input } from '../../../../shared/components/ui/Input';
import { Button } from '../../../../shared/components/ui/Button';

export function CustomerPicker({ value, onChange, onCreateNew }) {
  const [q, setQ] = useState('');
  const debouncedQ = useDebounce(q, 250);
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useLawyerCustomers({
    page: 1,
    page_size: 20,
    q: debouncedQ || undefined,
  });

  const items = data?.items ?? [];
  const selected = useMemo(() => items.find((c) => c.id === value), [items, value]);

  return (
    <div className="relative">
      <label className="label">Client</label>

      {value && selected ? (
        <div className="flex items-center justify-between gap-2 border border-ink-200 rounded-md px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
              <User size={14} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-navy-900 truncate">
                {selected.full_name}
              </div>
              <div className="text-xs text-ink-500 truncate">{selected.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange('', null)}
            className="text-xs text-ink-500 hover:text-danger-600"
          >
            Change
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full border border-ink-200 rounded-md px-3 py-2 text-left text-sm text-ink-500 hover:border-brand-400"
        >
          Select a customer…
        </button>
      )}

      {open && (
        <div className="absolute z-40 mt-2 w-full bg-white border border-ink-200 rounded-lg shadow-modal">
          <div className="p-3 border-b border-ink-200">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500"
              />
              <Input
                className="pl-8"
                placeholder="Search by name, email, or phone…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                autoFocus
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto">
            {isLoading ? (
              <div className="p-4 text-sm text-ink-500">Loading…</div>
            ) : items.length === 0 ? (
              <div className="p-4 text-sm text-ink-500">
                No customers found.{' '}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onCreateNew?.();
                  }}
                  className="ml-1 text-brand-700 hover:underline"
                >
                  Create one
                </button>
              </div>
            ) : (
              items.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onChange(c.id, c);
                    setOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-ink-50"
                >
                  <div className="w-8 h-8 rounded-full bg-ink-100 text-ink-600 flex items-center justify-center">
                    <User size={14} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-navy-900 truncate">
                      {c.full_name}
                    </div>
                    <div className="text-xs text-ink-500 truncate">
                      {c.email}
                      {c.phone ? ` · ${c.phone}` : ''}
                    </div>
                  </div>
                  {value === c.id && <Check size={14} className="text-brand-700" />}
                </button>
              ))
            )}
          </div>

          <div className="border-t border-ink-200 p-2 flex justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                onCreateNew?.();
              }}
            >
              <UserPlus size={14} className="mr-1" /> New customer
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}