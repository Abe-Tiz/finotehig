// src/shared/components/ui/SmartTable.jsx
import { useState, useMemo } from 'react';
import { Settings2, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { Card } from './Card';
import { Button } from './Button';
import { Skeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

export function SmartTable({ 
  columns, 
  data = [], 
  isLoading, 
  onRowClick, 
  renderActions,
  emptyStateIcon,
  emptyStateTitle,
  emptyStateDescription,
}) {
  const [showColMenu, setShowColMenu] = useState(false);
  const [sort, setSort] = useState({ key: columns[0]?.key || 'id', direction: 'desc' });
  
  // Initialize all columns as visible
  const [visibleCols, setVisibleCols] = useState(
    columns.reduce((acc, col) => ({ ...acc, [col.key]: true }), {})
  );

  const sortedData = useMemo(() => {
    return [...data].sort((a, b) => {
      let valA = a[sort.key];
      let valB = b[sort.key];

      // Handle custom render keys that don't exist directly on the object
      if (sort.key === 'participant') {
        valA = a.customer_name || a.lawyer_name;
        valB = b.customer_name || b.lawyer_name;
      }

      if (valA === valB) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;

      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();

      if (valA < valB) return sort.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sort.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sort]);

  const handleSort = (key) => {
    setSort(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const SortIcon = ({ columnKey }) => {
    if (sort.key !== columnKey) return <ArrowUpDown size={14} className="ml-1 opacity-30 group-hover:opacity-100 transition-opacity" />;
    return sort.direction === 'asc' ? <ArrowUp size={14} className="ml-1 text-brand-700" /> : <ArrowDown size={14} className="ml-1 text-brand-700" />;
  };

  if (isLoading) {
    return (
      <Card>
        <div className="p-6 space-y-4">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      </Card>
    );
  }

  if (!data.length) {
    return (
      <EmptyState
        icon={emptyStateIcon}
        title={emptyStateTitle || 'No records found'}
        description={emptyStateDescription || 'Try adjusting your filters.'}
      />
    );
  }

  return (
    <div className="space-y-4 relative">
      {/* Column Visibility Toolbar */}
      <div className="flex justify-end">
        <div className="relative">
          <Button variant="ghost" onClick={() => setShowColMenu(!showColMenu)} className="border border-ink-200 bg-white h-9 text-xs">
            <Settings2 size={14} className="mr-2" /> Columns
          </Button>
          {showColMenu && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-ink-200 rounded-lg shadow-lg z-30 p-2">
              <div className="text-[10px] font-bold text-ink-500 uppercase tracking-wider mb-2 px-2">Toggle Columns</div>
              {columns.map(col => (
                <label key={col.key} className="flex items-center gap-2 px-2 py-1.5 hover:bg-ink-50 rounded cursor-pointer text-xs text-navy-900">
                  <input
                    type="checkbox"
                    checked={visibleCols[col.key]}
                    onChange={(e) => setVisibleCols({ ...visibleCols, [col.key]: e.target.checked })}
                    className="rounded border-ink-300 text-brand-700 focus:ring-brand-500"
                  />
                  {col.label}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <Card className="overflow-visible border border-ink-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-ink-50/80 border-b border-ink-200 text-xs uppercase tracking-wider text-ink-500 font-semibold">
                {columns.map(col => visibleCols[col.key] && (
                  <th 
                    key={col.key} 
                    className={`p-4 ${col.sortable !== false ? 'cursor-pointer group hover:bg-ink-100' : ''} ${col.className || ''}`} 
                    onClick={() => col.sortable !== false && handleSort(col.key)}
                  >
                    <div className="flex items-center">
                      {col.label} {col.sortable !== false && <SortIcon columnKey={col.key} />}
                    </div>
                  </th>
                ))}
                {renderActions && <th className="p-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100 bg-white">
              {sortedData.map((row, idx) => (
                <tr 
                  key={row.id || row._id || idx} 
                  onClick={() => onRowClick && onRowClick(row)} 
                  className={`transition-colors ${onRowClick ? 'hover:bg-ink-50/50 cursor-pointer' : ''}`}
                >
                  {columns.map(col => visibleCols[col.key] && (
                    <td key={col.key} className={`p-4 text-sm ${col.className || ''}`}>
                      {col.render ? col.render(row[col.key], row) : row[col.key] || '—'}
                    </td>
                  ))}
                  {renderActions && (
                    <td className="p-4 text-right">
                      <div className="flex justify-end items-center gap-2">
                        {renderActions(row)}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}