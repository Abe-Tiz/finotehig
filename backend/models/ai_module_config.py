"""AI module configuration overrides, scoped by global/role/org/user.

Uses lazy collection access so this module can be imported before
MongoDB.init() is called.
"""

from __future__ import annotations

from datetime import datetime, timezone
from bson import ObjectId


def _col():
    from core.collections import Collections
    from core.database import get_collection
    return get_collection(Collections.AI_MODULE_CONFIGS)


def ensure_indexes() -> None:
    """Idempotent — safe to call from anywhere. (Real index creation
    happens in core.database.ensure_indexes(), this just re-runs it.)"""
    from core.collections import Collections
    from core.database import get_db, ASCENDING
    db = get_db()
    db[Collections.AI_MODULE_CONFIGS].create_index(
        [("module_key", ASCENDING), ("scope_type", ASCENDING), ("scope_id", ASCENDING)],
        unique=True, name="ux_ai_module_scope",
    )
    db[Collections.AI_MODULE_CONFIGS].create_index(
        [("scope_type", ASCENDING), ("scope_id", ASCENDING)],
        name="ix_ai_module_scope",
    )


def find_override(module_key: str, scope_type: str, scope_id):
    return _col().find_one({
        "module_key": module_key,
        "scope_type": scope_type,
        "scope_id": scope_id,
    })


def list_visible_overrides(scope_type: str, scope_id) -> list[dict]:
    return list(_col().find({
        "scope_type": scope_type,
        "scope_id": scope_id,
    }))


def upsert_override(
    *,
    module_key: str,
    scope_type: str,
    scope_id,
    enabled: bool | None,
    config: dict | None,
    actor_id: ObjectId,
) -> dict:
    now = datetime.now(timezone.utc)
    update: dict = {"updated_at": now, "updated_by": actor_id}
    if enabled is not None:
        update["enabled"] = enabled
    if config is not None:
        update["config"] = config

    _col().update_one(
        {"module_key": module_key, "scope_type": scope_type, "scope_id": scope_id},
        {
            "$set": update,
            "$setOnInsert": {
                "module_key": module_key,
                "scope_type": scope_type,
                "scope_id": scope_id,
                "created_at": now,
            },
        },
        upsert=True,
    )
    return _col().find_one({
        "module_key": module_key,
        "scope_type": scope_type,
        "scope_id": scope_id,
    })


def delete_override(module_key: str, scope_type: str, scope_id) -> bool:
    r = _col().delete_one({
        "module_key": module_key,
        "scope_type": scope_type,
        "scope_id": scope_id,
    })
    return r.deleted_count > 0


def all_overrides() -> list[dict]:
    return list(_col().find({}).sort([("module_key", 1), ("scope_type", 1)]))