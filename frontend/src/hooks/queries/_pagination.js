export function extractPaginated(res) {
  const body = res?.data ?? {};

  // Case 1: data is an array — meta lives at the top level
  if (Array.isArray(body.data)) {
    return {
      items: body.data,
      meta: { pagination: body.meta?.pagination ?? body.meta ?? {} },
    };
  }

  // Case 2: data is an object with items
  if (body.data && typeof body.data === 'object') {
    const items = body.data.items ?? body.data.results ?? [];
    const pagination =
      body.data.pagination ??
      body.data.meta?.pagination ??
      body.meta?.pagination ??
      body.meta ??
      {};
    return { items, meta: { pagination } };
  }

  return { items: [], meta: { pagination: {} } };
}

/**
 * Normalizes a single-item API response.
 */
export function extractOne(res) {
  return res?.data?.data ?? null;
}

/**
 * Small helper — computes pagination fields from a raw count.
 */
export function buildPagination(page, pageSize, total) {
  const total_pages = Math.max(1, Math.ceil((total || 0) / pageSize));
  return {
    page,
    page_size: pageSize,
    total,
    total_pages,
    has_next: page < total_pages,
    has_prev: page > 1,
  };
}