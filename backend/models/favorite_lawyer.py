"""Favorite lawyers — SRS FR-111."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def favorites_col():
    return get_collection(Collections.FAVORITE_LAWYERS)


def add(*, customer_id, lawyer_id) -> dict:
    doc = {
        "_id": new_object_id(),
        "customer_id": ObjectId(str(customer_id)),
        "lawyer_id": ObjectId(str(lawyer_id)),
        "created_at": utcnow(),
    }
    favorites_col().update_one(
        {
            "customer_id": doc["customer_id"],
            "lawyer_id": doc["lawyer_id"],
        },
        {"$setOnInsert": doc},
        upsert=True,
    )
    return doc


def remove(*, customer_id, lawyer_id) -> None:
    favorites_col().delete_one(
        {
            "customer_id": ObjectId(str(customer_id)),
            "lawyer_id": ObjectId(str(lawyer_id)),
        }
    )


def list_ids(customer_id) -> list[ObjectId]:
    return [
        d["lawyer_id"]
        for d in favorites_col().find({"customer_id": ObjectId(str(customer_id))})
    ]