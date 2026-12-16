"""Customer profile — SRS §3.11 (near-me search)."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def customers_col():
    return get_collection(Collections.CUSTOMER_PROFILES)

def create_or_update_profile(*, user_id, data: dict) -> dict:
    now = utcnow()
    customers_col().update_one(
        {"user_id": ObjectId(str(user_id))},
        {
            "$set": {**data, "updated_at": now},
            "$setOnInsert": {
                "_id": new_object_id(),
                "user_id": ObjectId(str(user_id)),
                "created_at": now,
            },
        },
        upsert=True,
    )
    return customers_col().find_one({"user_id": ObjectId(str(user_id))})

def find_profile_by_user(user_id) -> dict | None:
    return customers_col().find_one({"user_id": ObjectId(str(user_id))})


def add_favorite(customer_id, lawyer_id) -> None:
    get_collection(Collections.FAVORITE_LAWYERS).update_one(
        {
            "customer_id": ObjectId(str(customer_id)),
            "lawyer_id": ObjectId(str(lawyer_id)),
        },
        {
            "$setOnInsert": {
                "customer_id": ObjectId(str(customer_id)),
                "lawyer_id": ObjectId(str(lawyer_id)),
                "created_at": utcnow(),
            }
        },
        upsert=True,
    )


def remove_favorite(customer_id, lawyer_id) -> None:
    get_collection(Collections.FAVORITE_LAWYERS).delete_one(
        {
            "customer_id": ObjectId(str(customer_id)),
            "lawyer_id": ObjectId(str(lawyer_id)),
        }
    )


def list_favorites(customer_id) -> list[dict]:
    favs = list(
        get_collection(Collections.FAVORITE_LAWYERS).find(
            {"customer_id": ObjectId(str(customer_id))}
        )
    )
    if not favs:
        return []
    lawyer_ids = [f["lawyer_id"] for f in favs]
    return list(
        get_collection(Collections.LAWYER_PROFILES).find({"_id": {"$in": lawyer_ids}})
    )