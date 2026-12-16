"""
Standardized JSON response helpers.
All API responses follow: { "success": bool, "data": ..., "meta": ..., "error": ... }
""" 

from typing import Any
from flask import jsonify
from bson import ObjectId


def _sanitize(obj: Any) -> Any:
    """Recursively convert Mongo BSON types to JSON-safe types."""
    if isinstance(obj, ObjectId):
        return str(obj)
    if isinstance(obj, dict):
        return {k: _sanitize(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_sanitize(i) for i in obj]
    return obj


def success(
    data: Any = None,
    *,
    message: str | None = None,
    status: int = 200,
    meta: dict[str, Any] | None = None,
):
    body: dict[str, Any] = {"success": True, "data": _sanitize(data)}
    if message:
        body["message"] = message
    if meta:
        body["meta"] = _sanitize(meta)
    return jsonify(body), status


def created(data: Any = None, *, message: str | None = None, meta: dict | None = None):
    return success(data, message=message, status=201, meta=meta)


def no_content():
    return "", 204


def error(
    message: str,
    status: int = 400,
    *,
    code: str = "request_error",
    details: dict[str, Any] | None = None,
):
    body = {
        "success": False,
        "error": {
            "code": code,
            "message": message,
            "details": _sanitize(details) or {},
        },
    }
    return jsonify(body), status


def paginated(
    items: list,
    *,
    page: int,
    page_size: int,
    total: int,
    message: str | None = None,
):
    total_pages = (total + page_size - 1) // page_size if page_size else 0
    meta = {
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        }
    }
    return success(items, message=message, meta=meta)











# from typing import Any
# from flask import jsonify


# def success(
#     data: Any = None,
#     *,
#     message: str | None = None,
#     status: int = 200,
#     meta: dict[str, Any] | None = None,
# ):
#     body: dict[str, Any] = {"success": True, "data": data}
#     if message:
#         body["message"] = message
#     if meta:
#         body["meta"] = meta
#     return jsonify(body), status


# def created(data: Any = None, *, message: str | None = None, meta: dict | None = None):
#     return success(data, message=message, status=201, meta=meta)


# def no_content():
#     return "", 204


# def error(
#     *,
#     code: str,
#     message: str,
#     status: int = 400,
#     details: dict[str, Any] | None = None,
# ):
#     body = {
#         "success": False,
#         "error": {"code": code, "message": message, "details": details or {}},
#     }
#     return jsonify(body), status


# def paginated(
#     items: list,
#     *,
#     page: int,
#     page_size: int,
#     total: int,
#     message: str | None = None,
# ):
#     total_pages = (total + page_size - 1) // page_size if page_size else 0
#     meta = {
#         "pagination": {
#             "page": page,
#             "page_size": page_size,
#             "total": total,
#             "total_pages": total_pages,
#             "has_next": page < total_pages,
#             "has_prev": page > 1,
#         }
#     }
#     return success(items, message=message, meta=meta)
