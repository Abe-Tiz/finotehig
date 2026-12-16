"""
User service — SRS §3.7 (FR-63, FR-64, FR-67).
Profile management + admin user administration.
"""

from __future__ import annotations

import re
from bson import ObjectId

from core.audit import write_audit
from core.exceptions import NotFoundError, ValidationError
from core.logger import get_logger
from core.pagination import paginate
from models.user import (
    create_user,
    find_by_email,
    find_by_email_or_phone,
    find_by_id,
    find_by_phone,
    list_all as _list_all,
    public_user,
    set_status,
    soft_delete,
    update_user,
)
from models.user_role import get_role_slugs_for_user, assign_role
from models.role import find_role_by_slug, find_role_by_id
from core.security import hash_password
from core.exceptions import ConflictError, NotFoundError, ValidationError

# Add the notification service import
from services.notification_service import trigger_activity_notification
from services.system_admin_service import protect_system_admin, protect_system_admin_status

log = get_logger(__name__)


def admin_create_user(
    *,
    email: str,
    phone: str,
    password: str,
    full_name: str,
    user_type: str,
    role_slugs: list[str] | None = None,
    role_ids: list[str] | None = None,
    actor_id: str,
    send_activation_email: bool = False,
) -> dict:
    """
    Admin creates a user (FR-64) and optionally assigns roles by slug or id.
    Roles: prefer role_ids if provided, else role_slugs, else default for user_type.
    """
    if user_type not in ("lawyer", "customer", "admin", "support"):
        raise ValidationError("Invalid user_type.")
    if find_by_email(email):
        raise ConflictError("Email already registered.")
    if find_by_email_or_phone(phone):
        raise ConflictError("Phone already registered.")

    user = create_user(
        email=email,
        phone=phone,
        password=password,
        full_name=full_name,
        user_type=user_type,
    )
    set_status(user["_id"], "active")

    # Resolve target roles
    resolved_roles: list[dict] = []
    if role_ids:
        for rid in role_ids:
            r = find_role_by_id(rid)
            if not r:
                raise NotFoundError(f"Role not found: {rid}")
            resolved_roles.append(r)
    elif role_slugs:
        for slug in role_slugs:
            r = find_role_by_slug(slug)
            if not r:
                raise NotFoundError(f"Role not found: {slug}")
            resolved_roles.append(r)
    else:
        default = find_role_by_slug(user_type)
        if default:
            resolved_roles.append(default)

    assigned = []
    for r in resolved_roles:
        assign_role(user_id=user["_id"], role_id=r["_id"], assigned_by=actor_id)
        assigned.append(r["slug"])

    write_audit(
        module="user",
        action="admin_created",
        entity_type="user",
        entity_id=user["_id"],
        after_state={"email": email, "user_type": user_type, "roles": assigned},
        actor_id=ObjectId(actor_id),
    )
    return {
        "user": public_user(user),
        "roles": assigned,
    }


def get_user_effective_permissions(*, user_id: str) -> dict:
    """
    Preview the effective roles + permissions for a user (FR-70 hierarchy applied).
    """
    from models.user_role import (
        get_roles_for_user,
        get_permission_codes_for_user,
    )
    user = find_by_id(user_id)
    if not user:
        raise NotFoundError("User not found.")

    roles = get_roles_for_user(user_id)
    permissions = get_permission_codes_for_user(user_id)
    return {
        "user_id": str(user["_id"]),
        "roles": [{"id": str(r["_id"]), "slug": r["slug"], "name": r["name"]} for r in roles],
        "permissions": permissions,
        "permission_count": len(permissions),
    }

# ------------------------------------------------------------------
# Self profile — FR-63
# ------------------------------------------------------------------
def get_profile(user_id: str) -> dict:
    user = find_by_id(user_id)
    if not user:
        raise NotFoundError("User not found.")
    profile = public_user(user)
    profile["telegram_chat_id"] = user.get("telegram_chat_id")
    profile["mfa_enabled"] = bool(user.get("mfa_enabled", False))
    profile["roles"] = get_role_slugs_for_user(user_id)
    return profile


def update_profile(user_id: str, updates: dict) -> dict:
    allowed = {
        "full_name",
        "display_name",
        "preferred_language",
        "profile_photo_url",
    }
    filtered = {k: v for k, v in updates.items() if k in allowed}
    if not filtered:
        raise ValidationError("No valid fields to update.")

    if "preferred_language" in filtered and filtered["preferred_language"] not in ("en", "am"):
        raise ValidationError("preferred_language must be 'en' or 'am'.")

    before = find_by_id(user_id)
    after = update_user(user_id, filtered)

    write_audit(
        module="user",
        action="profile_updated",
        entity_type="user",
        entity_id=ObjectId(user_id),
        before_state={k: before.get(k) for k in filtered},
        after_state=filtered,
    )
    return public_user(after)


# ------------------------------------------------------------------
# Admin — FR-64
# ------------------------------------------------------------------
def admin_list_users(*, page: int = 1, page_size: int = 20, user_type: str | None = None,
                     status: str | None = None, search: str | None = None) -> dict:
    from core.database import get_collection
    from core.collections import Collections

    query: dict = {"deleted_at": None}
    if user_type:
        query["user_type"] = user_type
    if status:
        query["status"] = status
    search = (search or "").strip()[:100]
    if search:
        safe_search = re.escape(search)
        query["$or"] = [
            {"email": {"$regex": safe_search, "$options": "i"}},
            {"full_name": {"$regex": safe_search, "$options": "i"}},
            {"phone": {"$regex": safe_search, "$options": "i"}},
        ]

    result = paginate(
        collection=get_collection(Collections.USERS),
        query=query,
        page=page,
        page_size=page_size,
        projection={"password_hash": 0, "mfa_secret": 0},
        sort=[("created_at", -1)],
    )
    user_ids = [
        ObjectId(item["_id"])
        for item in result["items"]
        if ObjectId.is_valid(item.get("_id", ""))
    ]
    role_ids_by_user: dict[str, list[ObjectId]] = {}
    if user_ids:
        mappings = get_collection(Collections.USER_ROLES).find({"user_id": {"$in": user_ids}})
        for mapping in mappings:
            role_ids_by_user.setdefault(str(mapping["user_id"]), []).append(mapping["role_id"])
        role_ids = list({role_id for ids in role_ids_by_user.values() for role_id in ids})
        roles_by_id = {
            str(role["_id"]): role["slug"]
            for role in get_collection(Collections.ROLES).find(
                {"_id": {"$in": role_ids}, "deleted_at": None}, {"slug": 1}
            )
        } if role_ids else {}
        for item in result["items"]:
            item["roles"] = [
                roles_by_id[role_id]
                for role_id in map(str, role_ids_by_user.get(item["_id"], []))
                if role_id in roles_by_id
            ]
    return result


def admin_get_user(user_id: str) -> dict:
    user = find_by_id(user_id)
    if not user:
        raise NotFoundError("User not found.")
    doc = public_user(user)
    doc["roles"] = get_role_slugs_for_user(user_id)
    return doc


def admin_update_user(user_id: str, updates: dict, *, actor_id: str | None = None) -> dict:
    allowed = {
        "full_name", "display_name", "preferred_language",
        "profile_photo_url", "kyc_status", "kyc_tier",
    }
    unexpected = set(updates) - allowed
    if unexpected:
        raise ValidationError(f"Unsupported user fields: {', '.join(sorted(unexpected))}.")
    filtered = dict(updates)
    if not filtered:
        raise ValidationError("No valid fields to update.")

    for field in ("full_name", "display_name"):
        if field in filtered:
            if not isinstance(filtered[field], str):
                raise ValidationError(f"{field} must be text.")
            filtered[field] = filtered[field].strip()
            if field == "full_name" and not 2 <= len(filtered[field]) <= 120:
                raise ValidationError("full_name must be between 2 and 120 characters.")
            if field == "display_name" and len(filtered[field]) > 120:
                raise ValidationError("display_name must be at most 120 characters.")
    if "preferred_language" in filtered and filtered["preferred_language"] not in ("en", "am"):
        raise ValidationError("preferred_language must be 'en' or 'am'.")
    if "profile_photo_url" in filtered:
        photo_url = filtered["profile_photo_url"]
        if photo_url is not None and (not isinstance(photo_url, str) or len(photo_url) > 2048):
            raise ValidationError("profile_photo_url must be a URL string up to 2048 characters, or null.")
    if "kyc_status" in filtered and filtered["kyc_status"] not in ("none", "pending", "verified", "rejected"):
        raise ValidationError("Invalid KYC status.")
    if "kyc_tier" in filtered:
        tier = filtered["kyc_tier"]
        if isinstance(tier, bool) or not isinstance(tier, int) or not 0 <= tier <= 3:
            raise ValidationError("kyc_tier must be an integer between 0 and 3.")

    before = find_by_id(user_id)
    if not before:
        raise NotFoundError("User not found.")
    after = update_user(user_id, filtered)
    write_audit(
        module="user",
        action="admin_updated",
        entity_type="user",
        entity_id=ObjectId(user_id),
        before_state={k: before.get(k) for k in filtered},
        after_state=filtered,
        actor_id=ObjectId(actor_id) if actor_id else None,
    )
    return public_user(after)


#  Added actor_id and notifications
def admin_change_status(*, user_id: str, status: str, reason: str | None = None, actor_id: str = None) -> None:
    if status not in ("pending", "active", "suspended", "deactivated"):
        raise ValidationError("Invalid status.")
    before = find_by_id(user_id)
    if not before:
        raise NotFoundError("User not found.")
    protect_system_admin_status(before, status)
        
    set_status(user_id, status)
    
    write_audit(
        module="user",
        action="status_changed",
        entity_type="user",
        entity_id=ObjectId(user_id),
        before_state={"status": before.get("status")},
        after_state={"status": status},
        extra={"reason": reason} if reason else None,
        actor_id=ObjectId(actor_id) if actor_id else None,
    )

    #  TRIGGER OMNICHANNEL NOTIFICATIONS
    try:
        if status == "active":
            trigger_activity_notification(
                actor_id=actor_id,
                recipient_id=user_id,
                action="user_activated",
                entity_name="Account",
                extra_data={"full_name": before.get("full_name", "User")}
            )
        elif status == "suspended":
            trigger_activity_notification(
                actor_id=actor_id,
                recipient_id=user_id,
                action="user_suspended",
                entity_name="Account",
                extra_data={
                    "full_name": before.get("full_name", "User"),
                    "reason": reason or "Policy violation"
                }
            )
    except Exception as e:
        log.error("Failed to send status update notification for user %s: %s", user_id, e)


def admin_delete_user(user_id: str, *, actor_id: str | None = None) -> None:
    user = find_by_id(user_id)
    if not user:
        raise NotFoundError("User not found.")
    protect_system_admin(user)
    soft_delete(user_id)
    write_audit(
        module="user",
        action="deleted",
        entity_type="user",
        entity_id=ObjectId(user_id),
        before_state={"status": user.get("status")},
        after_state={"deleted": True},
        actor_id=ObjectId(actor_id) if actor_id else None,
    )
