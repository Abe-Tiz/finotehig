import { useState, useMemo } from 'react';

export function usePagination(initialPage = 1, initialSize = 20) {
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialSize);

  const params = useMemo(() => ({ page, page_size: pageSize }), [page, pageSize]);

  return {
    page,
    pageSize,
    params,
    setPage,
    setPageSize,
    next: () => setPage((p) => p + 1),
    prev: () => setPage((p) => Math.max(1, p - 1)),
    reset: () => setPage(1),
  };
}