"""Platform settings — SRS FR-75 → FR-82."""

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

SETTING_CATEGORIES = (
    "branding", "payment", "notification", "appointment",
    "document", "tax", "general",
)


def settings_col():
    return get_collection(Collections.SETTINGS)


def upsert_setting(*, key: str, value, category: str, data_type: str = "string",
                   description: str | None = None, updated_by=None) -> dict:
    if category not in SETTING_CATEGORIES:
        raise ValueError(f"Invalid setting category: {category}")
    now = utcnow()
    settings_col().update_one(
        {"key": key},
        {
            "$set": {
                "value": value,
                "category": category,
                "data_type": data_type,
                "description": description,
                "updated_by": updated_by,
                "updated_at": now,
            },
            "$setOnInsert": {"_id": new_object_id(), "key": key},
        },
        upsert=True,
    )
    return settings_col().find_one({"key": key})


def get_setting(key: str, default=None):
    doc = settings_col().find_one({"key": key})
    return doc["value"] if doc else default


def list_settings(category: str | None = None) -> list[dict]:
    q = {"category": category} if category else {}
    return list(settings_col().find(q).sort("key", 1))


def delete_setting(key: str) -> None:
    settings_col().delete_one({"key": key})