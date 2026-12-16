"""Document access audit — SRS FR-34."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def access_logs_col():
    return get_collection(Collections.DOCUMENT_ACCESS_LOGS)


def log_access(*, document_id, user_id, action: str,
               ip_address=None, user_agent=None) -> dict:
    doc = {
        "_id": new_object_id(),
        "document_id": ObjectId(str(document_id)),
        "user_id": ObjectId(str(user_id)),
        "action": action,
        "ip_address": ip_address,
        "user_agent": user_agent,
        "created_at": utcnow(),
    }
    access_logs_col().insert_one(doc)
    return doc


def list_access_logs(document_id, limit: int = 100) -> list[dict]:
    return list(
        access_logs_col()
        .find({"document_id": ObjectId(str(document_id))})
        .sort("created_at", -1)
        .limit(limit)
    )