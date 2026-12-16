"""Consultation chat messages — persistent, paginated, read-tracked."""
from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import utcnow


def messages_col():
    return get_collection(
        getattr(Collections, "CONSULTATION_MESSAGES", "consultation_messages")
    )


def ensure_indexes() -> None:
    """Call once at app startup."""
    messages_col().create_index([("consultation_id", 1), ("created_at", 1)])
    messages_col().create_index(
        [("consultation_id", 1), ("sender_id", 1), ("read_by", 1)]
    )


def create_message(
    *,
    consultation_id,
    sender_id,
    content,
    message_type="text",
    attachment_id=None,
) -> dict:
    doc = {
        "consultation_id": ObjectId(str(consultation_id)),
        "sender_id": ObjectId(str(sender_id)),
        "content": content or "",
        "message_type": message_type,
        "attachment_id": ObjectId(str(attachment_id)) if attachment_id else None,
        "read_by": [],
        "created_at": utcnow(),
    }
    res = messages_col().insert_one(doc)
    doc["_id"] = res.inserted_id
    return doc


def mark_all_read(consultation_id, reader_id) -> int:
    """Mark every message not sent by `reader_id` as read by them."""
    res = messages_col().update_many(
        {
            "consultation_id": ObjectId(str(consultation_id)),
            "sender_id": {"$ne": ObjectId(str(reader_id))},
            "read_by": {"$ne": ObjectId(str(reader_id))},
        },
        {"$addToSet": {"read_by": ObjectId(str(reader_id))}},
    )
    return res.modified_count