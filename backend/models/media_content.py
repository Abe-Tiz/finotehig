"""Media content (video/audio/article) — SRS FR-140."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

CONTENT_TYPES = ("video", "audio", "article")


def media_col():
    return get_collection(Collections.MEDIA_CONTENT)


def create_media(
    *, publisher_id, content_type: str, title: str, url: str,
    description: str | None = None, thumbnail_url: str | None = None,
    tags: list[str] | None = None, category_id=None,
) -> dict:
    if content_type not in CONTENT_TYPES:
        raise ValueError("Invalid content_type.")
    doc = {
        "_id": new_object_id(),
        "publisher_id": ObjectId(str(publisher_id)),
        "content_type": content_type,
        "title": title.strip(),
        "description": description,
        "url": url,
        "thumbnail_url": thumbnail_url,
        "tags": tags or [],
        "category_id": ObjectId(str(category_id)) if category_id else None,
        "status": "draft",
        "view_count": 0,
        "created_at": utcnow(),
    }
    media_col().insert_one(doc)
    return doc


def find_media(mid) -> dict | None:
    return media_col().find_one({"_id": ObjectId(str(mid))})


def list_media(
    *, status="published", content_type=None, category_id=None,
    tags=None, search=None, limit: int = 100,
) -> list[dict]:
    q: dict = {}
    if status:
        q["status"] = status
    if content_type:
        q["content_type"] = content_type
    if category_id:
        q["category_id"] = ObjectId(str(category_id))
    if tags:
        q["tags"] = {"$in": tags}
    if search:
        q["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]
    return list(media_col().find(q).sort("created_at", -1).limit(limit))


def set_media_status(mid, status: str) -> dict | None:
    media_col().update_one({"_id": ObjectId(str(mid))}, {"$set": {"status": status}})
    return find_media(mid)


def increment_view(mid) -> None:
    media_col().update_one({"_id": ObjectId(str(mid))}, {"$inc": {"view_count": 1}})




def update_media(mid, updates: dict) -> dict | None:
    """
    Partially update a media item's mutable fields.
    """
    protected = {"_id", "publisher_id", "created_at", "status"}
    safe = {k: v for k, v in updates.items() if k not in protected}
    
    if safe:
        safe["updated_at"] = utcnow()
        media_col().update_one(
            {"_id": ObjectId(str(mid))},
            {"$set": safe}
        )
    return find_media(mid)    