"""Search history — SRS FR-105, FR-106."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def history_col():
    return get_collection(Collections.SEARCH_HISTORY)


def log_search(*, user_id, query: str, filters: dict | None,
               results_count: int) -> dict:
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)) if user_id else None,
        "query": query,
        "filters": filters or {},
        "results_count": results_count,
        "created_at": utcnow(),
    }
    history_col().insert_one(doc)
    return doc