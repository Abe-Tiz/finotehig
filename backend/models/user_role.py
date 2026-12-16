"""
User ↔ Role junction — SRS FR-70, FR-71.
Resolves role hierarchy when computing effective permissions.
"""

from bson import ObjectId

from core.collections import Collections
from core.database import get_collection
from models.base import new_object_id, utcnow


def ur_col():
    return get_collection(Collections.USER_ROLES)


# ==================================================================
# Role assignment
# ==================================================================
def assign_role(*, user_id, role_id, assigned_by, expires_at=None) -> dict:
    doc = {
        "_id": new_object_id(),
        "user_id": ObjectId(str(user_id)),
        "role_id": ObjectId(str(role_id)),
        "assigned_at": utcnow(),
        "assigned_by": ObjectId(str(assigned_by)),
        "expires_at": expires_at,
    }
    ur_col().update_one(
        {"user_id": doc["user_id"], "role_id": doc["role_id"]},
        {"$setOnInsert": doc},
        upsert=True,
    )
    return doc


def revoke_role(*, user_id, role_id) -> None:
    ur_col().delete_one(
        {"user_id": ObjectId(str(user_id)), "role_id": ObjectId(str(role_id))}
    )


def get_roles_for_user(user_id) -> list[dict]:
    """Return full role documents for a user (excluding deleted roles)."""
    roles_col = get_collection(Collections.ROLES)
    mappings = list(ur_col().find({"user_id": ObjectId(str(user_id))}))
    role_ids = [m["role_id"] for m in mappings]
    return list(roles_col.find({"_id": {"$in": role_ids}, "deleted_at": None}))


def get_role_slugs_for_user(user_id) -> list[str]:
    return [r["slug"] for r in get_roles_for_user(user_id)]


# ==================================================================
# Role hierarchy resolution (FR-70)
# ==================================================================
def _expand_role_ids_with_parents(role_ids: set[ObjectId],
                                  max_depth: int = 10) -> set[ObjectId]:
    """
    Recursively walk parent_role_id chain and return the full set of
    role ids (direct + inherited parents). Guards against cycles with
    a depth limit and a visited set.
    """
    if not role_ids:
        return set()
    roles_col = get_collection(Collections.ROLES)
    seen: set[ObjectId] = set(role_ids)
    frontier: list[ObjectId] = list(role_ids)

    for _ in range(max_depth):
        if not frontier:
            break
        parents = roles_col.find(
            {"_id": {"$in": frontier}, "parent_role_id": {"$ne": None}},
            {"parent_role_id": 1},
        )
        next_ids: set[ObjectId] = set()
        for p in parents:
            pid = p.get("parent_role_id")
            if pid and pid not in seen:
                seen.add(pid)
                next_ids.add(pid)
        frontier = list(next_ids)

    return seen


def get_permission_codes_for_user(user_id) -> list[str]:
    """
    Resolve user → direct roles → inherited parent roles → permissions.
    Returns a de-duplicated, alphabetically sorted list of permission codes.
    """
    roles = get_roles_for_user(user_id)
    if not roles:
        return []

    direct_ids = {r["_id"] for r in roles}
    all_role_ids = _expand_role_ids_with_parents(direct_ids)

    rp = get_collection(Collections.ROLE_PERMISSIONS)
    perms_col = get_collection(Collections.PERMISSIONS)
    mappings = list(rp.find({"role_id": {"$in": list(all_role_ids)}}))
    perm_ids = list({m["permission_id"] for m in mappings})
    perms = list(perms_col.find({"_id": {"$in": perm_ids}, "deleted_at": None}))
    return sorted({p["code"] for p in perms})


def get_inherited_role_ids(user_id) -> dict:
    """Debug helper — shows direct vs inherited role ids."""
    roles = get_roles_for_user(user_id)
    direct_ids = {r["_id"] for r in roles}
    all_ids = _expand_role_ids_with_parents(direct_ids)
    inherited_ids = all_ids - direct_ids
    return {
        "direct": [str(x) for x in direct_ids],
        "inherited": [str(x) for x in inherited_ids],
        "total": [str(x) for x in all_ids],
    }












# """User ↔ Role junction — SRS FR-71."""

# from bson import ObjectId
# from core.collections import Collections
# from core.database import get_collection
# from models.base import new_object_id, utcnow


# def ur_col():
#     return get_collection(Collections.USER_ROLES)


# def assign_role(*, user_id, role_id, assigned_by, expires_at=None) -> dict:
#     doc = {
#         "_id": new_object_id(),
#         "user_id": ObjectId(str(user_id)),
#         "role_id": ObjectId(str(role_id)),
#         "assigned_at": utcnow(),
#         "assigned_by": ObjectId(str(assigned_by)),
#         "expires_at": expires_at,
#     }
#     ur_col().update_one(
#         {"user_id": doc["user_id"], "role_id": doc["role_id"]},
#         {"$setOnInsert": doc},
#         upsert=True,
#     )
#     return doc


# def revoke_role(*, user_id, role_id) -> None:
#     ur_col().delete_one(
#         {"user_id": ObjectId(str(user_id)), "role_id": ObjectId(str(role_id))}
#     )


# def get_roles_for_user(user_id) -> list[dict]:
#     """Return full role documents for a user."""
#     ur = ur_col()
#     roles_col = get_collection(Collections.ROLES)
#     mappings = list(ur.find({"user_id": ObjectId(str(user_id))}))
#     role_ids = [m["role_id"] for m in mappings]
#     return list(roles_col.find({"_id": {"$in": role_ids}, "deleted_at": None}))


# def get_role_slugs_for_user(user_id) -> list[str]:
#     return [r["slug"] for r in get_roles_for_user(user_id)]


# # def get_permission_codes_for_user(user_id) -> list[str]:
# #     """Resolve user → roles → permissions (with role inheritance)."""
# #     roles = get_roles_for_user(user_id)
# #     # Include parent roles (role inheritance — SRS FR-70)
# #     all_role_ids = set()
# #     for r in roles:
# #         all_role_ids.add(r["_id"])
# #         if r.get("parent_role_id"):
# #             all_role_ids.add(r["parent_role_id"])

# #     rp = get_collection(Collections.ROLE_PERMISSIONS)
# #     perms_col = get_collection(Collections.PERMISSIONS)
# #     mappings = list(rp.find({"role_id": {"$in": list(all_role_ids)}}))
# #     perm_ids = list({m["permission_id"] for m in mappings})
# #     perms = list(perms_col.find({"_id": {"$in": perm_ids}}))
# #     return sorted({p["code"] for p in perms})


# def _expand_role_ids_with_parents(role_ids: set[ObjectId]) -> set[ObjectId]:
#     """Recursively include parent roles (FR-70)."""
#     roles_col = get_collection(Collections.ROLES)
#     seen: set[ObjectId] = set(role_ids)
#     frontier = list(role_ids)
#     depth_guard = 0
#     while frontier and depth_guard < 10:
#         depth_guard += 1
#         parents = roles_col.find(
#             {"_id": {"$in": frontier}, "parent_role_id": {"$ne": None}},
#             {"parent_role_id": 1},
#         )
#         new_ids: set[ObjectId] = set()
#         for p in parents:
#             pid = p.get("parent_role_id")
#             if pid and pid not in seen:
#                 seen.add(pid)
#                 new_ids.add(pid)
#         frontier = list(new_ids)
#     return seen


# def get_permission_codes_for_user(user_id) -> list[str]:
#     """
#     Resolve user → roles → (inherited) permissions.
#     Uses role hierarchy (FR-70).
#     """
#     roles = get_roles_for_user(user_id)
#     direct_ids = {r["_id"] for r in roles}
#     all_role_ids = _expand_role_ids_with_parents(direct_ids)

#     rp = get_collection(Collections.ROLE_PERMISSIONS)
#     perms_col = get_collection(Collections.PERMISSIONS)
#     mappings = list(rp.find({"role_id": {"$in": list(all_role_ids)}}))
#     perm_ids = list({m["permission_id"] for m in mappings})
#     perms = list(perms_col.find({"_id": {"$in": perm_ids}}))
#     return sorted({p["code"] for p in perms})