"""Case categories — SRS FR-6."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def categories_col():
    return get_collection(Collections.CASE_CATEGORIES)


def create_category(*, name: str, name_am: str | None = None,
                    parent_category_id: ObjectId | None = None,
                    description: str | None = None) -> dict:
    doc = {
        "_id": new_object_id(),
        "name": name.strip(),
        "name_am": name_am,
        "parent_category_id": parent_category_id,
        "description": description,
        "is_active": True,
        "created_at": utcnow(),
    }
    categories_col().insert_one(doc)
    return doc


def list_categories(active_only: bool = True) -> list[dict]:
    q = {"is_active": True} if active_only else {}
    return list(categories_col().find(q).sort("name", 1))


def find_category(category_id) -> dict | None:
    return categories_col().find_one({"_id": ObjectId(str(category_id))})