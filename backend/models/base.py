"""
Base document utilities shared by all models.
Provides: timestamps, soft-delete, ObjectId conversion, sanitization.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from bson import ObjectId



def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_object_id() -> ObjectId:
    return ObjectId()


def to_object_id(value: Any) -> ObjectId | None:
    """Safely convert string/bytes/ObjectId to ObjectId."""
    if value is None:
        return None
    if isinstance(value, ObjectId):
        return value
    try:
        return ObjectId(str(value))
    except Exception:
        return None


def serialize_doc(doc: dict | None) -> dict | None:
    """Convert ObjectId + datetime to JSON-safe primitives."""
    if doc is None:
        return None
    out = {}
    for k, v in doc.items():
        if isinstance(v, ObjectId):
            out[k] = str(v)
        elif isinstance(v, datetime):
            out[k] = v.isoformat()
        elif isinstance(v, dict):
            out[k] = serialize_doc(v)
        elif isinstance(v, list):
            out[k] = [
                str(i) if isinstance(i, ObjectId)
                else i.isoformat() if isinstance(i, datetime)
                else serialize_doc(i) if isinstance(i, dict)
                else i
                for i in v
            ]
        else:
            out[k] = v
    return out


def with_timestamps(doc: dict, *, is_update: bool = False) -> dict:
    """Add created_at/updated_at to a document dict."""
    now = utcnow()
    doc = dict(doc)
    if not is_update:
        doc.setdefault("created_at", now)
    doc["updated_at"] = now
    return doc


def strip_sensitive(doc: dict, fields: list[str]) -> dict:
    """Remove sensitive fields before returning to API clients."""
    return {k: v for k, v in doc.items() if k not in fields}