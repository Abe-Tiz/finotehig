"""Case timeline / activity feed — SRS FR-4, FR-8."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

EVENT_TYPES = (
    "status_change",
    "note_added",
    "document_uploaded",
    "appointment",
    "payment",
    "other",
)


def timeline_col():
    return get_collection(Collections.CASE_TIMELINE_EVENTS)


def add_event(*, case_id, event_type: str, actor_id, description: str,
              metadata: dict | None = None) -> dict:
    if event_type not in EVENT_TYPES:
        raise ValueError(f"Invalid event_type: {event_type}")
    now = utcnow()
    doc = {
        "_id": new_object_id(),
        "case_id": ObjectId(str(case_id)),
        "event_type": event_type,
        "actor_id": ObjectId(str(actor_id)),
        "description": description,
        "metadata": metadata or {},
        "occurred_at": now,
        "created_at": now,
    }
    timeline_col().insert_one(doc)
    return doc


def list_timeline(case_id, limit: int = 200) -> list[dict]:
    return list(
        timeline_col()
        .find({"case_id": ObjectId(str(case_id))})
        .sort("occurred_at", -1)
        .limit(limit)
    )