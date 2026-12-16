"""Role ↔ Permission junction — SRS FR-69."""

from bson import ObjectId
# Compatibility alias for pymongo imports
from pymongo import UpdateOne as _UpdateOne

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def rp_col():
    return get_collection(Collections.ROLE_PERMISSIONS)


def grant_permission(*, role_id, permission_id, granted_by) -> dict:
    doc = {
        "_id": new_object_id(),
        "role_id": ObjectId(str(role_id)),
        "permission_id": ObjectId(str(permission_id)),
        "granted_at": utcnow(),
        "granted_by": ObjectId(str(granted_by)),
    }
    rp_col().update_one(
        {"role_id": doc["role_id"], "permission_id": doc["permission_id"]},
        {"$setOnInsert": doc},
        upsert=True,
    )
    return doc


def revoke_permission(*, role_id, permission_id) -> None:
    rp_col().delete_one(
        {"role_id": ObjectId(str(role_id)), "permission_id": ObjectId(str(permission_id))}
    )


def grant_many_permissions(*, role_id, permission_ids: list, granted_by) -> int:
    """Upsert a batch of permissions. Returns count of newly-granted."""
    if not permission_ids:
        return 0
    now = utcnow()
    role_oid = ObjectId(str(role_id))
    granted_by_oid = ObjectId(str(granted_by))

    # Fetch existing to know what's new
    existing = {
        m["permission_id"]
        for m in rp_col().find(
            {"role_id": role_oid, "permission_id": {"$in": [ObjectId(str(p)) for p in permission_ids]}},
            {"permission_id": 1},
        )
    }

    ops = []
    for pid in permission_ids:
        pid_oid = ObjectId(str(pid))
        ops.append(
            _UpdateOne(
                {"role_id": role_oid, "permission_id": pid_oid},
                {
                    "$setOnInsert": {
                        "role_id": role_oid,
                        "permission_id": pid_oid,
                        "granted_at": now,
                        "granted_by": granted_by_oid,
                    }
                },
                upsert=True,
            )
        )
    if ops:
        rp_col().bulk_write(ops, ordered=False)

    return len([p for p in permission_ids if ObjectId(str(p)) not in existing])


def revoke_many_permissions(*, role_id, permission_ids: list) -> int:
    if not permission_ids:
        return 0
    result = rp_col().delete_many(
        {
            "role_id": ObjectId(str(role_id)),
            "permission_id": {"$in": [ObjectId(str(p)) for p in permission_ids]},
        }
    )
    return result.deleted_count


def list_permissions_for_role(role_id) -> list[ObjectId]:
    return [
        m["permission_id"]
        for m in rp_col().find({"role_id": ObjectId(str(role_id))})
    ]


def list_roles_for_permission(permission_id) -> list[ObjectId]:
    return [
        m["role_id"]
        for m in rp_col().find({"permission_id": ObjectId(str(permission_id))})
    ]


