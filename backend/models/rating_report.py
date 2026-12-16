"""Rating reports — SRS FR-125."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def reports_col():
    return get_collection(Collections.RATING_REPORTS)


def create_report(*, rating_id, reporter_id, reason: str) -> dict:
    doc = {
        "_id": new_object_id(),
        "rating_id": ObjectId(str(rating_id)),
        "reporter_id": ObjectId(str(reporter_id)),
        "reason": reason,
        "status": "pending",
        "created_at": utcnow(),
    }
    reports_col().update_one(
        {"rating_id": doc["rating_id"], "reporter_id": doc["reporter_id"]},
        {"$setOnInsert": doc}, upsert=True,
    )
    return doc


def list_reports(status: str | None = None) -> list[dict]:
    q = {"status": status} if status else {}
    return list(reports_col().find(q).sort("created_at", -1))