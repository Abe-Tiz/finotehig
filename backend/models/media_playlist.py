"""Playlists — SRS FR-142."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def playlists_col():
    return get_collection(Collections.MEDIA_PLAYLISTS)


def create_playlist(*, user_id, name: str, items: list[dict] | None = None) -> dict:
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)),
        "name": name.strip(),
        "items": items or [],
        "created_at": utcnow(),
    }
    playlists_col().insert_one(doc)
    return doc


def list_playlists(user_id) -> list[dict]:
    return list(playlists_col().find({"user_id": ObjectId(str(user_id))})
                .sort("created_at", -1))


def add_to_playlist(*, playlist_id, media_type: str, media_id, order: int = 0) -> dict | None:
    playlists_col().update_one(
        {"_id": ObjectId(str(playlist_id))},
        {"$push": {"items": {
            "media_type": media_type,
            "media_id": ObjectId(str(media_id)),
            "order": order,
        }}},
    )
    return playlists_col().find_one({"_id": ObjectId(str(playlist_id))})