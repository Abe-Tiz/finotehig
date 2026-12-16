import { useState, useMemo } from 'react';

export function useDataTable({
  data = [],
  searchKeys = [],
  filterDefinitions = [],
  initialSort = null,
  initialPageSize = 10,
}) {
  const [search, setSearchRaw] = useState('');
  const [filterValues, setFilterValues] = useState(() => {
    const init = {};
    filterDefinitions.forEach((f) => {
      init[f.key] = f.defaultValue ?? 'all';
    });
    return init;
  });
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeRaw] = useState(initialPageSize);

  const setSearch = (value) => {
    setSearchRaw(value);
    setPage(1);
  };

  const setPageSize = (value) => {
    setPageSizeRaw(value);
    setPage(1);
  };

  /* ---------------- Filter ---------------- */
  const filteredData = useMemo(() => {
    const term = search.trim().toLowerCase();
    return data.filter((row) => {
      if (term && searchKeys.length > 0) {
        const hit = searchKeys.some((key) =>
          String(row[key] ?? '').toLowerCase().includes(term)
        );
        if (!hit) return false;
      }
      for (const def of filterDefinitions) {
        const val = filterValues[def.key];
        if (val == null || val === 'all' || val === '') continue;
        const rowVal = String(row[def.key] ?? '').toLowerCase();
        if (rowVal !== String(val).toLowerCase()) return false;
      }
      return true;
    });
  }, [data, search, searchKeys, filterDefinitions, filterValues]);

  /* ---------------- Sort ---------------- */
  const sortedData = useMemo(() => {
    if (!sort?.key) return filteredData;
    const { key, dir } = sort;
    return [...filteredData].sort((a, b) => {
      let av = a[key];
      let bv = b[key];
      if (typeof av === 'string') av = av.toLowerCase();
      if (typeof bv === 'string') bv = bv.toLowerCase();
      if (av == null) av = '';
      if (bv == null) bv = '';
      if (av < bv) return dir === 'asc' ? -1 : 1;
      if (av > bv) return dir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredData, sort]);

  /* ---------------- Paginate ---------------- */
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * pageSize;
  const paginatedData = sortedData.slice(startIdx, startIdx + pageSize);

  /* ---------------- Handlers ---------------- */
  const toggleSort = (key) => {
    setSort((prev) =>
      prev?.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'asc' }
    );
  };

  const setFilter = (key, value) => {
    setFilterValues((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setSearchRaw('');
    const reset = {};
    filterDefinitions.forEach((f) => {
      reset[f.key] = f.defaultValue ?? 'all';
    });
    setFilterValues(reset);
    setSort(initialSort);
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    filterDefinitions.some((f) => {
      const def = f.defaultValue ?? 'all';
      return filterValues[f.key] !== def;
    });

  return {
    search, setSearch,
    filterValues, setFilter,
    sort, toggleSort,
    page: currentPage, setPage,
    pageSize, setPageSize,
    totalPages,
    startIdx,
    endIdx: Math.min(startIdx + pageSize, sortedData.length),
    totalCount: sortedData.length,
    totalUnfiltered: data.length,
    paginatedData,
    hasActiveFilters,
    clearFilters,
  };
}