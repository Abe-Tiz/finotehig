"""Role model — SRS §3.8 (FR-68 → FR-74)."""

from bson import ObjectId
from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, serialize_doc, utcnow


def roles_col():
    return get_collection(Collections.ROLES)


def create_role(
    *,
    name: str,
    slug: str,
    description: str | None = None,
    parent_role_id: ObjectId | None = None,
    is_default: bool = False,
    is_system: bool = False,
) -> dict:
    doc = {
        "_id": new_object_id(),
        "name": name.strip(),
        "slug": slug.strip().lower(),
        "description": description,
        "is_default": is_default,
        "is_system": is_system,
        "parent_role_id": parent_role_id,
        "created_at": utcnow(),
        "updated_at": None,
        "deleted_at": None,
    }
    roles_col().insert_one(doc)
    return doc


def find_role_by_id(role_id) -> dict | None:
    return roles_col().find_one({"_id": ObjectId(str(role_id)), "deleted_at": None})


def find_role_by_slug(slug: str) -> dict | None:
    return roles_col().find_one({"slug": slug.strip().lower(), "deleted_at": None})


def list_roles() -> list[dict]:
    return list(roles_col().find({"deleted_at": None}).sort("name", 1))


def update_role(role_id, updates: dict) -> dict | None:
    updates = dict(updates)
    updates.pop("_id", None)
    updates["updated_at"] = utcnow()
    roles_col().update_one({"_id": ObjectId(str(role_id))}, {"$set": updates})
    return find_role_by_id(role_id)


def delete_role(role_id) -> None:
    roles_col().update_one(
        {"_id": ObjectId(str(role_id))}, {"$set": {"deleted_at": utcnow()}}
    )


def role_with_permissions(role: dict) -> dict:
    """Enrich a role with its permission codes."""
    rp_col = get_collection(Collections.ROLE_PERMISSIONS)
    perm_col = get_collection(Collections.PERMISSIONS)
    mappings = list(rp_col.find({"role_id": role["_id"]}))
    perm_ids = [m["permission_id"] for m in mappings]
    perms = list(perm_col.find({"_id": {"$in": perm_ids}}))
    role_out = serialize_doc(role)
    role_out["permissions"] = [p["code"] for p in perms]
    return role_out