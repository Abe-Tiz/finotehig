"""Event certificates — SRS FR-139."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def certificates_col():
    return get_collection(Collections.EVENT_CERTIFICATES)


def issue_certificate(*, event_id, user_id, certificate_url: str) -> dict:
    doc = {
        "_id": new_object_id(),
        "event_id": ObjectId(str(event_id)),
        "user_id": ObjectId(str(user_id)),
        "certificate_url": certificate_url,
        "issued_at": utcnow(),
    }
    certificates_col().update_one(
        {"event_id": doc["event_id"], "user_id": doc["user_id"]},
        {"$setOnInsert": doc}, upsert=True,
    )
    return certificates_col().find_one({
        "event_id": doc["event_id"], "user_id": doc["user_id"],
    })


def list_for_user(user_id) -> list[dict]:
    return list(certificates_col().find({"user_id": ObjectId(str(user_id))}))