"""Immutable log of payment toggle changes — SRS FR-85."""

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def toggle_logs_col():
    return get_collection(Collections.PAYMENT_TOGGLE_LOGS)


def record_toggle_change(
    *,
    scope: str,
    previous_value: bool,
    new_value: bool,
    reason: str,
    changed_by,
    scheduled_for=None,
    applied_at=None,
) -> dict:
    doc = {
        "_id": new_object_id(),
        "scope": scope,
        "previous_value": previous_value,
        "new_value": new_value,
        "reason": reason,
        "changed_by": changed_by,
        "scheduled_for": scheduled_for,
        "applied_at": applied_at,
        "created_at": utcnow(),
    }
    toggle_logs_col().insert_one(doc)
    return doc


def list_toggle_logs(scope: str | None = None, limit: int = 100) -> list[dict]:
    q = {"scope": scope} if scope else {}
    return list(toggle_logs_col().find(q).sort("created_at", -1).limit(limit))