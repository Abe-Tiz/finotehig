import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, ChevronUp, ChevronDown, Filter, X } from 'lucide-react';
import { Skeleton } from './Skeleton';
import { EmptyState } from './EmptyState';
import { Button } from './Button';
import { Pagination } from './Pagination';

/**
 * Universal data table.
 *
 * Usage:
 *   <DataTable
 *     rows={items}
 *     loading={isLoading}
 *     columns={[
 *       { key: 'full_name', label: 'Name', sortable: true },
 *       { key: 'email', label: 'Email' },
 *       { key: 'status', label: 'Status', render: (r) => <Chip>{r.status}</Chip> },
 *     ]}
 *     filters={[{ key: 'user_type', label: 'Type', options: [...] }]}
 *     searchable
 *     searchKeys={['full_name', 'email']}
 *     page={meta?.page} pageSize={meta?.page_size} totalPages={meta?.total_pages}
 *     onPageChange={(p) => setFilters({ ...filters, page: p })}
 *     serverSide
 *     onSearchChange={(q) => setFilters({ ...filters, search: q })}
 *     onFilterChange={(key, value) => setFilters({ ...filters, [key]: value })}
 *     mobilePrimaryKey="full_name"
 *     rowActions={(r) => <Link to={`/x/${r._id}`}>View</Link>}
 *   />
 */
export function DataTable({
  rows = [],
  loading = false,
  columns = [],
  filters = [],
  searchable = false,
  searchPlaceholder = 'Search…',
  searchKeys = [],
  page,
  pageSize,
  totalPages,
  onPageChange,
  onSearchChange,
  onFilterChange,
  serverSide = false,
  initialSortKey,
  initialSortDir = 'asc',
  mobilePrimaryKey,
  rowActions,
  onRowClick,
  emptyStateMessage,
  emptyStateDescription,
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState(initialSortKey);
  const [sortDir, setSortDir] = useState(initialSortDir);
  const [filterState, setFilterState] = useState({});
  const [showFilters, setShowFilters] = useState(false);

  // Client-side search (only if not serverSide)
  const searched = useMemo(() => {
    if (serverSide || !query) return rows;
    const q = query.toLowerCase();
    const keys = searchKeys.length ? searchKeys : columns.map((c) => c.key);
    return rows.filter((r) =>
      keys.some((k) => String(r[k] ?? '').toLowerCase().includes(q))
    );
  }, [rows, query, searchKeys, columns, serverSide]);

  // Client-side filter (only if not serverSide)
  const filtered = useMemo(() => {
    if (serverSide) return searched;
    return searched.filter((r) =>
      Object.entries(filterState).every(([k, v]) => {
        if (!v) return true;
        return String(r[k] ?? '') === String(v);
      })
    );
  }, [searched, filterState, serverSide]);

  // Client-side sort (only if not serverSide)
  const sorted = useMemo(() => {
    if (serverSide || !sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir, serverSide]);

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const onSearchInput = (v) => {
    setQuery(v);
    if (serverSide) onSearchChange?.(v);
  };

  const onFilterInput = (key, v) => {
    setFilterState((s) => ({ ...s, [key]: v }));
    if (serverSide) onFilterChange?.(key, v);
  };

  const clearAll = () => {
    setQuery('');
    setFilterState({});
    if (serverSide) {
      onSearchChange?.('');
      filters.forEach((f) => onFilterChange?.(f.key, ''));
    }
  };

  const hasActiveFilters =
    query || Object.values(filterState).some((v) => v);
  
    // ── DEBUG ───────────────────────────────────────────────────────
  if (typeof window !== 'undefined') {
    console.log('[DataTable]', {
      rowsLen: rows?.length,
      loading,
      columnsLen: columns?.length,
      serverSide,
      page,
      totalPages,
      willShowPager: totalPages > 1,
    });
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      {(searchable || filters.length > 0) && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {searchable && (
              <div className="relative flex-1 min-w-[200px]">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
                <input
                  className="input pl-9"
                  placeholder={searchPlaceholder === 'Search…' ? t('common.search') : searchPlaceholder}
                  aria-label={t('common.search')}
                  value={query}
                  onChange={(e) => onSearchInput(e.target.value)}
                />
              </div>
            )}

            {filters.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowFilters((v) => !v)}
                className={showFilters || hasActiveFilters ? 'ring-1 ring-brand-300' : ''}
                >
                <Filter size={14} className="mr-1" /> {t('common.filters')}
                {hasActiveFilters && (
                  <span className="ml-1 w-5 h-5 rounded-full bg-brand-500 text-white text-[10px] flex items-center justify-center">
                    {Object.values(filterState).filter(Boolean).length + (query ? 1 : 0)}
                  </span>
                )}
              </Button>
            )}

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearAll}>
                <X size={14} className="mr-1" /> {t('common.clear')}
              </Button>
            )}
          </div>

          {/* Filter row — collapsible */}
          {filters.length > 0 && showFilters && (
            <div className="flex flex-wrap items-center gap-3 p-3 bg-ink-50 rounded-md">
              {filters.map((f) => (
                <div key={f.key} className="flex items-center gap-2">
                  <label className="text-xs text-ink-500 whitespace-nowrap">{f.label}</label>
                  {f.type === 'text' ? (
                    <input
                      className="input max-w-[180px]"
                      value={filterState[f.key] || ''}
                      onChange={(e) => onFilterInput(f.key, e.target.value)}
                      placeholder={f.placeholder || ''}
                    />
                  ) : (
                    <select
                      className="input max-w-[180px]"
                      value={filterState[f.key] || ''}
                      onChange={(e) => onFilterInput(f.key, e.target.value)}
                    >
                      <option value="">{t('common.all')}</option>
                      {(f.options || []).map((o) => (
                        <option key={o.value ?? o} value={o.value ?? o}>
                          {o.label ?? o}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Loading skeleton */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          title={emptyStateMessage || t('common.nothing_here')}
          description={emptyStateDescription || (hasActiveFilters ? t('common.adjust_filters') : undefined)}
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-ink-100 text-ink-600">
                <tr>
                  {columns.map((c) => (
                    <th
                      key={c.key}
                      className={`text-left px-5 py-3 whitespace-nowrap ${
                        c.sortable ? 'cursor-pointer select-none hover:text-brand-700' : ''
                      } ${c.headerClassName || ''}`}
                      onClick={c.sortable ? () => toggleSort(c.key) : undefined}
                    >
                      <span className="inline-flex items-center gap-1">
                        {c.label}
                        {c.sortable && sortKey === c.key && (
                          sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
                        )}
                      </span>
                    </th>
                  ))}
                  {rowActions && <th className="px-5 py-3 text-right">{t('common.actions')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-200">
                {sorted.map((r, i) => (
                  <tr
                    key={r._id || i}
                    className={`hover:bg-ink-50 ${onRowClick ? 'cursor-pointer' : ''}`}
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                  >
                    {columns.map((c) => (
                      <td key={c.key} className={`px-5 py-3 ${c.className || ''}`}>
                        {c.render ? c.render(r) : (r[c.key] ?? '—')}
                      </td>
                    ))}
                    {rowActions && (
                      <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        {rowActions(r)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {sorted.map((r, i) => (
              <div
                key={r._id || i}
                className={`card card-body ${onRowClick ? 'cursor-pointer' : ''}`}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
              >
                {mobilePrimaryKey && (
                  <div className="font-semibold text-navy-900 mb-3">
                    {r[mobilePrimaryKey] ?? '—'}
                  </div>
                )}
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  {columns
                    .filter((c) => c.key !== mobilePrimaryKey)
                    .map((c) => (
                      <div key={c.key}>
                        <dt className="text-xs text-ink-500">{c.label}</dt>
                        <dd className="text-navy-900 truncate">
                          {c.render ? c.render(r) : (r[c.key] ?? '—')}
                        </dd>
                      </div>
                    ))}
                </dl>
                {rowActions && (
                  <div className="mt-3 pt-3 border-t border-ink-100" onClick={(e) => e.stopPropagation()}>
                    {rowActions(r)}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <Pagination
              page={page || 1}
              totalPages={totalPages}
              onChange={onPageChange}
            />
          )}
        </>
      )}
    </div>
  );
}
