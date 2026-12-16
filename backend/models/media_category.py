"""
Media categories — SRS FR-142.
Supports admin-created custom categories + sub-categories.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def categories_col():
    return get_collection(Collections.MEDIA_CATEGORIES)


def create_category(
    *,
    name: str,
    name_am: str | None = None,
    parent_id=None,
    description: str | None = None,
    created_by=None,
) -> dict:
    """Create a custom category (admin-only via route)."""
    existing = categories_col().find_one({"name": name, "deleted_at": None})
    if existing:
        return existing

    doc = {
        "_id": new_object_id(),
        "name": name.strip(),
        "name_am": name_am.strip() if name_am else None,
        "parent_id": ObjectId(str(parent_id)) if parent_id else None,
        "description": description,
        "source": "custom" if created_by else "seed",
        "created_by": ObjectId(str(created_by)) if created_by else None,
        "is_active": True,
        "created_at": utcnow(),
        "updated_at": utcnow(),
        "deleted_at": None,
    }
    categories_col().insert_one(doc)
    return doc


def upsert_category(*, name: str, name_am: str | None = None, parent_id=None) -> dict:
    """Idempotent upsert used by seed scripts."""
    categories_col().update_one(
        {"name": name},
        {
            "$set": {
                "name": name,
                "name_am": name_am,
                "parent_id": ObjectId(str(parent_id)) if parent_id else None,
                "updated_at": utcnow(),
            },
            "$setOnInsert": {
                "_id": new_object_id(),
                "source": "seed",
                "is_active": True,
                "created_at": utcnow(),
            },
        },
        upsert=True,
    )
    return categories_col().find_one({"name": name})


def list_categories(*, active_only: bool = True) -> list[dict]:
    q: dict = {"deleted_at": None}
    if active_only:
        q["is_active"] = True
    return list(categories_col().find(q).sort([("parent_id", 1), ("name", 1)]))


def find_category(cid) -> dict | None:
    return categories_col().find_one({"_id": ObjectId(str(cid)), "deleted_at": None})


def update_category(cid, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates["updated_at"] = utcnow()
    categories_col().update_one({"_id": ObjectId(str(cid))}, {"$set": updates})
    return find_category(cid)


def soft_delete_category(cid) -> None:
    categories_col().update_one(
        {"_id": ObjectId(str(cid))},
        {"$set": {"deleted_at": utcnow(), "is_active": False}},
    )


def count_media_in_category(cid) -> int:
    """Used to prevent deleting in-use categories."""
    return get_collection(Collections.MEDIA_CONTENT).count_documents(
        {"category_id": ObjectId(str(cid))}
    )