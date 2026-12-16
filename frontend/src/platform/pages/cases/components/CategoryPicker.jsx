// src/platform/pages/cases/components/CategoryPicker.jsx
import { FolderOpen, AlertCircle } from 'lucide-react';
import { useCaseCategories } from '../../../../hooks/queries/useCasesQuery';
import { Select } from '../../../../shared/components/ui/Select';

export function CategoryPicker({ value, onChange }) {
  const { data, isLoading, isError, error } = useCaseCategories();

  const options = [
    { value: '', label: 'No category' },
    ...(data ?? []).map((c) => ({
      value: c._id || c.id,
      label: c.name || c.title || 'Unnamed',
    })),
  ];

  if (isError) {
    return (
      <div>
        <label className="label">Category</label>
        <div className="text-xs text-danger-600 flex items-start gap-2 border border-danger-200 bg-danger-50 rounded-md p-2">
          <AlertCircle size={12} className="mt-0.5 shrink-0" />
          <span>
            Could not load categories ({error?.response?.status || 'network'})
          </span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="label flex items-center gap-1">
        <FolderOpen size={12} />
        Category
        {isLoading && <span className="text-xs text-ink-500 ml-1">(loading…)</span>}
        {!isLoading && data && (
          <span className="text-xs text-ink-500 ml-1">({data.length})</span>
        )}
      </label>
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={options}
        disabled={isLoading}
      />
      {!isLoading && data && data.length === 0 && (
        <p className="text-xs text-warning-600 mt-1">
          ⚠️ No categories seeded. Run:{' '}
          <code>python -m migrations.seed_case_categories</code>
        </p>
      )}
    </div>
  );
}