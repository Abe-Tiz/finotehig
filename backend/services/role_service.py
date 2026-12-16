"""
Role service — SRS §3.8 (FR-68 → FR-74).
Dynamic role CRUD + permission assignment + role hierarchy.
"""

from __future__ import annotations

from bson import ObjectId

from core.audit import write_audit
from core.exceptions import (
    ConflictError,
    NotFoundError,
    PermissionDeniedError,
    ValidationError,
)
from core.logger import get_logger
from models.role import (
    create_role,
    delete_role,
    find_role_by_id,
    find_role_by_slug,
    list_roles as _list_roles,
    role_with_permissions,
    update_role,
)

from models.user_role import assign_role, get_roles_for_user, revoke_role
from models.user import find_by_id
from services.system_admin_service import protect_system_admin_role


from models.permission import (
    create_permission,
    find_permission_by_code,
    find_permission_by_id,
    list_permissions as _list_permissions,
    soft_delete_permission,
    update_permission,
    find_permissions_by_codes,
)
from models.role_permission import (
    grant_permission,
    grant_many_permissions,
    list_permissions_for_role,
    revoke_many_permissions,
    revoke_permission,
)



log = get_logger(__name__)


# ==================================================================
# Roles CRUD — FR-68
# ==================================================================
def list_roles() -> list[dict]:
    return [role_with_permissions(r) for r in _list_roles()]


def get_role(role_id: str) -> dict:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    return role_with_permissions(role)


def create_new_role(
    *,
    name: str,
    slug: str,
    description: str | None = None,
    parent_role_id: str | None = None,
    actor_id: str,
) -> dict:
    if not name or not slug:
        raise ValidationError("name and slug are required.")
    if find_role_by_slug(slug):
        raise ConflictError(f"Role slug '{slug}' already exists.")

    parent = None
    if parent_role_id:
        parent = find_role_by_id(parent_role_id)
        if not parent:
            raise NotFoundError("Parent role not found.")

    role = create_role(
        name=name,
        slug=slug.lower(),
        description=description,
        parent_role_id=parent["_id"] if parent else None,
    )

    write_audit(
        module="role",
        action="created",
        entity_type="role",
        entity_id=role["_id"],
        after_state={"name": name, "slug": slug},
        actor_id=ObjectId(actor_id),
    )
    return role_with_permissions(role)


def update_existing_role(
    *, role_id: str, updates: dict, actor_id: str
) -> dict:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    if role.get("is_system") and "slug" in updates:
        raise PermissionDeniedError("Cannot change slug of a system role.")

    allowed = {"name", "description", "parent_role_id"}
    filtered = {k: v for k, v in updates.items() if k in allowed}
    if not filtered:
        raise ValidationError("No valid fields to update.")

    if "parent_role_id" in filtered and filtered["parent_role_id"]:
        if str(filtered["parent_role_id"]) == str(role_id):
            raise ValidationError("Role cannot be its own parent.")
        filtered["parent_role_id"] = ObjectId(str(filtered["parent_role_id"]))

    before = {k: role.get(k) for k in filtered}
    updated = update_role(role_id, filtered)

    write_audit(
        module="role",
        action="updated",
        entity_type="role",
        entity_id=role["_id"],
        before_state=before,
        after_state=filtered,
        actor_id=ObjectId(actor_id),
    )
    return role_with_permissions(updated)


def delete_existing_role(*, role_id: str, actor_id: str) -> None:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    if role.get("is_system"):
        raise PermissionDeniedError("Cannot delete a system role.")
    delete_role(role_id)
    write_audit(
        module="role",
        action="deleted",
        entity_type="role",
        entity_id=role["_id"],
        before_state={"name": role.get("name")},
        actor_id=ObjectId(actor_id),
    )


# ==================================================================
# Permissions — FR-69
# ==================================================================
# def list_all_permissions(module: str | None = None) -> list[dict]:
#     return _list_permissions(module=module)
def _serialize(doc: dict) -> dict:
    """Convert Mongo document to JSON-safe dict."""
    if doc is None:
        return None
    out = {}
    for k, v in doc.items():
        if isinstance(v, ObjectId):
            out[k] = str(v)
        elif isinstance(v, dict):
            out[k] = _serialize(v)
        elif isinstance(v, list):
            out[k] = [
                _serialize(i) if isinstance(i, dict)
                else str(i) if isinstance(i, ObjectId)
                else i
                for i in v
            ]
        else:
            out[k] = v
    return out


def list_all_permissions(module: str | None = None) -> list[dict]:
    return [_serialize(doc) for doc in _list_permissions(module=module)]

def add_permission_to_role(
    *, role_id: str, permission_code: str, actor_id: str
) -> None:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    perm = find_permission_by_code(permission_code)
    if not perm:
        raise NotFoundError(f"Permission '{permission_code}' not found.")

    grant_permission(
        role_id=role["_id"],
        permission_id=perm["_id"],
        granted_by=ObjectId(actor_id),
    )
    write_audit(
        module="role",
        action="permission_granted",
        entity_type="role",
        entity_id=role["_id"],
        after_state={"permission": permission_code},
        actor_id=ObjectId(actor_id),
    )


def remove_permission_from_role(
    *, role_id: str, permission_code: str, actor_id: str
) -> None:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    perm = find_permission_by_code(permission_code)
    if not perm:
        raise NotFoundError(f"Permission '{permission_code}' not found.")
    revoke_permission(role_id=role["_id"], permission_id=perm["_id"])
    write_audit(
        module="role",
        action="permission_revoked",
        entity_type="role",
        entity_id=role["_id"],
        before_state={"permission": permission_code},
        actor_id=ObjectId(actor_id),
    )


# ==================================================================
# User ↔ Role assignment — FR-71
# ==================================================================
def assign_role_to_user(
    *, user_id: str, role_id: str, actor_id: str, expires_at=None
) -> None:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    assign_role(
        user_id=user_id,
        role_id=role["_id"],
        assigned_by=ObjectId(actor_id),
        expires_at=expires_at,
    )
    write_audit(
        module="role",
        action="assigned_to_user",
        entity_type="user",
        entity_id=ObjectId(user_id),
        after_state={"role": role.get("slug")},
        actor_id=ObjectId(actor_id),
    )


def revoke_role_from_user(*, user_id: str, role_id: str, actor_id: str) -> None:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    user = find_by_id(user_id)
    if user:
        protect_system_admin_role(user, role.get("slug", ""))
    revoke_role(user_id=user_id, role_id=role_id)
    write_audit(
        module="role",
        action="revoked_from_user",
        entity_type="user",
        entity_id=ObjectId(user_id),
        before_state={"role_id": role_id},
        actor_id=ObjectId(actor_id),
    )


def get_user_roles(user_id: str) -> list[dict]:
    return get_roles_for_user(user_id)



# ==================================================================
# Bulk permission grant/revoke
# ==================================================================
def bulk_grant_permissions(
    *, role_id: str, permission_codes: list[str], actor_id: str
) -> dict:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    if not permission_codes:
        raise ValidationError("permission_codes must be a non-empty list.")

    perms = find_permissions_by_codes(permission_codes)
    found_codes = {p["code"] for p in perms}
    missing = sorted(set(permission_codes) - found_codes)
    if missing:
        raise NotFoundError(f"Unknown permission codes: {missing}")

    new_count = grant_many_permissions(
        role_id=role["_id"],
        permission_ids=[p["_id"] for p in perms],
        granted_by=actor_id,
    )

    write_audit(
        module="role",
        action="bulk_permissions_granted",
        entity_type="role",
        entity_id=role["_id"],
        after_state={"added": new_count, "total_attempted": len(permission_codes)},
        actor_id=ObjectId(actor_id),
    )
    return {
        "role": role_with_permissions(role),
        "added": new_count,
        "total_requested": len(permission_codes),
    }


def bulk_revoke_permissions(
    *, role_id: str, permission_codes: list[str], actor_id: str
) -> dict:
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    if role.get("is_system") and role.get("slug") == "admin":
        raise PermissionDeniedError("Cannot revoke permissions from the admin role.")

    perms = find_permissions_by_codes(permission_codes)
    removed = revoke_many_permissions(
        role_id=role["_id"],
        permission_ids=[p["_id"] for p in perms],
    )

    write_audit(
        module="role",
        action="bulk_permissions_revoked",
        entity_type="role",
        entity_id=role["_id"],
        before_state={"removed": removed},
        actor_id=ObjectId(actor_id),
    )
    return {
        "role": role_with_permissions(role),
        "removed": removed,
    }


def replace_role_permissions(
    *, role_id: str, permission_codes: list[str], actor_id: str
) -> dict:
    """Set role permissions to exactly the given list (add + remove)."""
    role = find_role_by_id(role_id)
    if not role:
        raise NotFoundError("Role not found.")
    if role.get("is_system") and role.get("slug") == "admin":
        raise PermissionDeniedError("Cannot modify the admin role's permissions.")

    perms = find_permissions_by_codes(permission_codes)
    found_codes = {p["code"] for p in perms}
    missing = sorted(set(permission_codes) - found_codes)
    if missing:
        raise NotFoundError(f"Unknown permission codes: {missing}")

    target_ids = {p["_id"] for p in perms}
    current_ids = set(list_permissions_for_role(role["_id"]))

    to_add = list(target_ids - current_ids)
    to_remove = list(current_ids - target_ids)

    if to_add:
        grant_many_permissions(
            role_id=role["_id"], permission_ids=to_add, granted_by=actor_id
        )
    if to_remove:
        revoke_many_permissions(role_id=role["_id"], permission_ids=to_remove)

    write_audit(
        module="role",
        action="permissions_replaced",
        entity_type="role",
        entity_id=role["_id"],
        before_state={"count": len(current_ids)},
        after_state={"count": len(target_ids), "added": len(to_add), "removed": len(to_remove)},
        actor_id=ObjectId(actor_id),
    )
    return role_with_permissions(find_role_by_id(role_id))    
