"""Rating moderation log — SRS FR-124, FR-129."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def moderations_col():
    return get_collection(Collections.RATING_MODERATIONS)


def log_moderation(*, rating_id, action: str, moderator_id, reason: str | None = None) -> dict:
    doc = {
        "_id": new_object_id(),
        "rating_id": ObjectId(str(rating_id)),
        "action": action,
        "reason": reason,
        "moderator_id": ObjectId(str(moderator_id)),
        "created_at": utcnow(),
    }
    moderations_col().insert_one(doc)
    return doc