"""Bookmarks — SRS FR-141."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def bookmarks_col():
    return get_collection(Collections.MEDIA_BOOKMARKS)


def add_bookmark(*, user_id, media_type: str, media_id) -> dict:
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)),
        "media_type": media_type,
        "media_id": ObjectId(str(media_id)),
        "created_at": utcnow(),
    }
    bookmarks_col().update_one(
        {"user_id": doc["user_id"], "media_type": media_type, "media_id": doc["media_id"]},
        {"$setOnInsert": doc}, upsert=True,
    )
    return doc


def remove_bookmark(*, user_id, media_type: str, media_id) -> None:
    bookmarks_col().delete_one({
        "user_id": ObjectId(str(user_id)),
        "media_type": media_type,
        "media_id": ObjectId(str(media_id)),
    })


def list_bookmarks(user_id) -> list[dict]:
    return list(bookmarks_col().find({"user_id": ObjectId(str(user_id))})
                .sort("created_at", -1))