"""Rating responses (right of reply) — SRS FR-123."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def responses_col():
    return get_collection(Collections.RATING_RESPONSES)


def create_response(*, rating_id, responder_id, response_text: str) -> dict:
    doc = {
        "_id": new_object_id(),
        "rating_id": ObjectId(str(rating_id)),
        "responder_id": ObjectId(str(responder_id)),
        "response_text": response_text,
        "created_at": utcnow(),
    }
    responses_col().insert_one(doc)
    return doc


def find_response(rating_id) -> dict | None:
    return responses_col().find_one({"rating_id": ObjectId(str(rating_id))})