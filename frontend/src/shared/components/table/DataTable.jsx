import { useState, useMemo, useEffect, useRef } from 'react'; // ✅ useMemo added
import {
  Search, ChevronDown, ChevronUp, ArrowUpDown, Columns,
  LayoutGrid, List, X, SlidersHorizontal,
} from 'lucide-react';
import { Input } from '../ui/Input';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { useDataTable } from '../../../hooks/useDataTable';
import { TablePagination } from './TablePagination';

function SortIcon({ active, dir }) {
  if (!active) return <ArrowUpDown size={13} className="text-slate-300 group-hover:text-slate-400" />;
  return dir === 'asc'
    ? <ChevronUp size={14} className="text-brand-700" />
    : <ChevronDown size={14} className="text-brand-700" />;
}

function ColumnVisibilityMenu({ columns, visibility, onToggle }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
      >
        <Columns size={16} className="text-slate-500" />
        <span className="hidden sm:inline">Columns</span>
        <ChevronDown
          size={14}
          className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-slate-200 shadow-xl z-30 p-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="px-2.5 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Toggle columns
          </div>
          {columns.map((col) => (
            <label
              key={col.key}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm ${
                col.alwaysVisible ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50 cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={col.alwaysVisible ? true : visibility[col.key] !== false}
                disabled={col.alwaysVisible}
                onChange={() => onToggle(col.key)}
                className="w-4 h-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
              />
              <span className="text-slate-700">{col.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function DataTable({
  data = [],
  columns,
  renderActions = null,
  searchKeys = [],
  searchPlaceholder = 'Search...',
  filters = [],
  isLoading = false,
  loadingRowCount = 6,
  emptyState = { title: 'No results', description: 'Try adjusting your search or filters.' },
  pageSizeOptions = [6, 10, 25, 50],
  defaultPageSize = 10,
  defaultSort = null,
  renderGrid = null,
  defaultView = 'table',
  toolbarRight = null,
  onRowClick = null,
  rowKey = (row) => row.id || row._id,
  className = '',
}) {
  const table = useDataTable({
    data,
    searchKeys,
    filterDefinitions: filters,
    initialSort: defaultSort,
    initialPageSize: defaultPageSize,
  });

  /* -------- append actions column (if renderActions provided) -------- */
  const effectiveColumns = useMemo(() => {
    if (!renderActions) return columns;
    if (columns.some((c) => c.key === 'actions')) return columns;
    return [
      ...columns,
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        alwaysVisible: true,
        render: renderActions,
      },
    ];
  }, [columns, renderActions]);

  /* -------- view state -------- */
  const [view, setView] = useState(renderGrid ? defaultView : 'table');

  /* -------- column visibility (init from effectiveColumns) -------- */
  const [visibility, setVisibility] = useState(() => {
    const init = {};
    effectiveColumns.forEach((c) => {
      init[c.key] = !c.defaultHidden;
    });
    return init;
  });

  /* -------- keep visibility in sync if column list changes -------- */
  useEffect(() => {
    setVisibility((prev) => {
      const next = {};
      let changed = false;
      effectiveColumns.forEach((c) => {
        if (c.key in prev) {
          next[c.key] = prev[c.key];
        } else {
          next[c.key] = !c.defaultHidden;
          changed = true;
        }
      });
      // If number of keys differs, column was removed → also changed
      if (Object.keys(prev).length !== effectiveColumns.length) changed = true;
      return changed ? next : prev;
    });
  }, [effectiveColumns]);

  const toggleColumn = (key) =>
    setVisibility((v) => ({ ...v, [key]: !v[key] }));

  const visibleColumns = effectiveColumns.filter(
    (c) => c.alwaysVisible || visibility[c.key]
  );

  const clearSearch = () => table.setSearch('');

  /* ---------- Toolbar ---------- */
  const Toolbar = (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3 sm:p-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4">
        <div className="relative w-full lg:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <Input
            placeholder={searchPlaceholder}
            className="pl-10 pr-9 bg-slate-50/60 border-slate-200 focus:bg-white"
            value={table.search}
            onChange={(e) => table.setSearch(e.target.value)}
          />
          {table.search && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          {filters.map((f) => (
            <div className="relative" key={f.key}>
              <select
                className="appearance-none bg-white border border-slate-200 text-slate-700 py-2.5 pl-4 pr-10 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 outline-none cursor-pointer shadow-sm"
                value={table.filterValues[f.key]}
                onChange={(e) => table.setFilter(f.key, e.target.value)}
              >
                {f.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
            </div>
          ))}

          {table.hasActiveFilters && (
            <button
              type="button"
              onClick={table.clearFilters}
              className="inline-flex items-center gap-1.5 h-[42px] px-3 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <SlidersHorizontal size={14} /> Clear
            </button>
          )}

          <ColumnVisibilityMenu
            columns={effectiveColumns}   
            visibility={visibility}
            onToggle={toggleColumn}
          />

          {renderGrid && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setView('table')}
                className={`h-[42px] px-3 inline-flex items-center justify-center transition-colors ${
                  view === 'table' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-50'
                }`}
                aria-label="Table view"
              >
                <List size={16} />
              </button>
              <button
                type="button"
                onClick={() => setView('grid')}
                className={`h-[42px] px-3 inline-flex items-center justify-center transition-colors ${
                  view === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-50'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid size={16} />
              </button>
            </div>
          )}

          {toolbarRight}
        </div>
      </div>
    </div>
  );

  /* ---------- Content ---------- */
  let content;

  if (isLoading) {
    content = (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
        {Array.from({ length: loadingRowCount }).map((_, i) => (
          <Skeleton key={i} className="h-12 rounded-xl" />
        ))}
      </div>
    );
  } else if (table.paginatedData.length === 0) {
    content = (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
        <EmptyState title={emptyState.title} description={emptyState.description} />
      </div>
    );
  } else if (view === 'table') {
    content = (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70">
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-slate-500 whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => table.toggleSort(col.key)}
                        className={`group inline-flex items-center gap-1.5 hover:text-slate-800 transition-colors ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.label}</span>
                        <SortIcon active={table.sort?.key === col.key} dir={table.sort?.dir} />
                      </button>
                    ) : (
                      <span>{col.label}</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {table.paginatedData.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`group transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-slate-50/70' : 'hover:bg-slate-50/50'
                  }`}
                >
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3.5 align-middle ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      } ${col.className || ''}`}
                    >
                      {col.render ? col.render(row) : String(row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={table.page}
          totalPages={table.totalPages}
          setPage={table.setPage}
          pageSize={table.pageSize}
          setPageSize={table.setPageSize}
          pageSizeOptions={pageSizeOptions}
          startIdx={table.startIdx}
          endIdx={table.endIdx}
          totalCount={table.totalCount}
        />
      </div>
    );
  } else {
    content = (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {table.paginatedData.map((row) => (
            <div key={rowKey(row)}>{renderGrid(row)}</div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm mt-4">
          <TablePagination
            page={table.page}
            totalPages={table.totalPages}
            setPage={table.setPage}
            pageSize={table.pageSize}
            setPageSize={table.setPageSize}
            pageSizeOptions={pageSizeOptions}
            startIdx={table.startIdx}
            endIdx={table.endIdx}
            totalCount={table.totalCount}
          />
        </div>
      </>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {Toolbar}
      {content}
    </div>
  );
}