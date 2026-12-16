"""Offset pagination helper."""

from __future__ import annotations

from typing import Any


def paginate(
    *,
    collection,
    query: dict,
    page: int = 1,
    page_size: int = 20,
    projection: dict | None = None,
    sort: list[tuple[str, int]] | None = None,
) -> dict[str, Any]:
    """
    Offset pagination.

    Returns:
        {
          items: [...],
          page, page_size, total, total_pages,
          has_next, has_prev,
        }
    """
    page = max(int(page or 1), 1)
    page_size = max(min(int(page_size or 20), 100), 1)
    skip = (page - 1) * page_size

    total = collection.count_documents(query)

    cursor = collection.find(query, projection or {})
    if sort:
        cursor = cursor.sort(sort)
    items = list(cursor.skip(skip).limit(page_size))

    for item in items:
        if "_id" in item:
            item["_id"] = str(item["_id"])
        if "actor_id" in item and item["actor_id"] is not None:
            item["actor_id"] = str(item["actor_id"])
        if "user_id" in item and item["user_id"] is not None:
            item["user_id"] = str(item["user_id"])
        if "recipient_id" in item and item["recipient_id"] is not None:
            item["recipient_id"] = str(item["recipient_id"])
        if "entity_id" in item and item["entity_id"] is not None:
            item["entity_id"] = str(item["entity_id"])
        if "created_at" in item and hasattr(item["created_at"], "isoformat"):
            item["created_at"] = item["created_at"].isoformat()

    total_pages = (total + page_size - 1) // page_size if page_size else 0

    return {
        "items": items,
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_prev": page > 1,
    }


def paginate_response(
    *,
    collection,
    query: dict,
    page: int = 1,
    page_size: int = 20,
    projection: dict | None = None,
    sort: list[tuple[str, int]] | None = None,
) -> tuple[list, dict[str, Any]]:
    """
    Convenience wrapper — returns `(items, meta_pagination)` so callers can do:

        items, meta = paginate_response(collection=..., query={}, ...)
        return success(items, meta={"pagination": meta})
    """
    result = paginate(
        collection=collection,
        query=query,
        page=page,
        page_size=page_size,
        projection=projection,
        sort=sort,
    )
    meta = {
        "page":        result["page"],
        "page_size":   result["page_size"],
        "total":       result["total"],
        "total_pages": result["total_pages"],
        "has_next":    result["has_next"],
        "has_prev":    result["has_prev"],
    }
    return result["items"], meta


def parse_pagination_args(args) -> tuple[int, int]:
    """
    Extract `(page, page_size)` from a Flask `request.args` mapping.
    Handles legacy `limit` param.
    """
    try:
        page = max(1, int(args.get("page", 1)))
    except (TypeError, ValueError):
        page = 1

    raw_size = args.get("page_size") or args.get("limit") or 20
    try:
        page_size = max(1, min(100, int(raw_size)))
    except (TypeError, ValueError):
        page_size = 20

    return page, page_size