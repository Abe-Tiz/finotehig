"""Permission model — SRS §3.8 (FR-68 → FR-74). Supports custom permissions."""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow

PERMISSION_ACTIONS = (
    "create", "read", "update", "delete",
    "approve", "moderate", "configure", "execute",
)


def permissions_col():
    return get_collection(Collections.PERMISSIONS)


def create_permission(
    *,
    code: str,
    module: str,
    action: str,
    description: str | None = None,
    source: str = "custom",       # "seed" | "custom"
    created_by=None,
) -> dict:
    if action not in PERMISSION_ACTIONS:
        raise ValueError(f"Invalid action: {action}")

    code = code.strip().lower()
    # Ensure code has the "<module>.<action>" shape or is freeform
    # Freeform codes are allowed for enterprise-defined permissions,
    # e.g. "billing.refund.approve"

    doc = {
        "_id": new_object_id(),
        "code": code,
        "module": module.strip().lower(),
        "action": action,
        "description": description,
        "source": source,                 # "seed" | "custom"
        "created_by": ObjectId(str(created_by)) if created_by else None,
        "created_at": utcnow(),
        "updated_at": None,
        "deleted_at": None,
    }
    permissions_col().insert_one(doc)
    return doc


def find_permission_by_id(permission_id) -> dict | None:
    return permissions_col().find_one(
        {"_id": ObjectId(str(permission_id)), "deleted_at": None}
    )


def find_permission_by_code(code: str) -> dict | None:
    return permissions_col().find_one({"code": code.strip().lower(), "deleted_at": None})


def list_permissions(
    *,
    module: str | None = None,
    source: str | None = None,
    search: str | None = None,
    include_deleted: bool = False,
) -> list[dict]:
    q: dict = {}
    if not include_deleted:
        q["deleted_at"] = None
    if module:
        q["module"] = module.strip().lower()
    if source:
        q["source"] = source
    if search:
        q["$or"] = [
            {"code": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]
    return list(permissions_col().find(q).sort("code", 1))


def update_permission(permission_id, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates.pop("code", None)          # immutable identifier
    updates.pop("source", None)        # immutable provenance
    if "module" in updates:
        updates["module"] = updates["module"].strip().lower()
    updates["updated_at"] = utcnow()
    permissions_col().update_one(
        {"_id": ObjectId(str(permission_id))}, {"$set": updates}
    )
    return find_permission_by_id(permission_id)


def soft_delete_permission(permission_id) -> None:
    """Only `custom` permissions can be soft-deleted."""
    permissions_col().update_one(
        {"_id": ObjectId(str(permission_id))},
        {"$set": {"deleted_at": utcnow()}},
    )


def find_permissions_by_codes(codes: list[str]) -> list[dict]:
    cleaned = [c.strip().lower() for c in codes]
    return list(permissions_col().find({"code": {"$in": cleaned}, "deleted_at": None}))