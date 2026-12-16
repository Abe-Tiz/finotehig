"""
Authentication service — SRS §3.7 (FR-60 → FR-66).
Handles: register, login, refresh, logout, password reset, MFA.
"""

from __future__ import annotations
import os
from datetime import datetime, timezone

from bson import ObjectId

from core.audit import write_audit
from core.collections import Collections
from core.database import get_collection
from core.exceptions import (
    AuthenticationError,
    BadRequestError,
    ConflictError,
    NotFoundError,
    ValidationError,
)
from core.logger import get_logger
from core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_mfa_secret,
    generate_mfa_uri,
    generate_secure_token,
    hash_password,
    password_reset_expiry,
    verify_mfa_code,
    verify_password,
)
from models.role import find_role_by_slug
from models.user import (
    authenticate as model_authenticate,
    create_user,
    find_by_email,
    find_by_email_or_phone,
    find_by_id,
    set_password,
    set_status,
    update_user,
)
from models.user_role import (
    assign_role,
    get_permission_codes_for_user,
    get_role_slugs_for_user,
)

# Added trigger_activity_notification
from services.notification_service import notify_admins, trigger_activity_notification
from services.system_admin_service import protect_system_admin_status

log = get_logger(__name__)

# ------------------------------------------------------------------
# Password reset tokens stored in a dedicated collection
# ------------------------------------------------------------------
def _reset_tokens_col():
    return get_collection("password_reset_tokens")


# ==================================================================
# Register — SRS FR-60
# ==================================================================
def register(
    *,
    email: str,
    phone: str,
    password: str,
    full_name: str,
    user_type: str,
    preferred_language: str = "en",
) -> dict:
    if user_type not in ("lawyer", "customer"):
        raise ValidationError("user_type must be 'lawyer' or 'customer'.")
    if len(password) < 8:
        raise ValidationError("Password must be at least 8 characters.")

    if find_by_email(email):
        raise ConflictError("An account with this email already exists.")
    if find_by_email_or_phone(phone):
        raise ConflictError("An account with this phone already exists.")

    user = create_user(
        email=email,
        phone=phone,
        password=password,
        full_name=full_name,
        user_type=user_type,
        preferred_language=preferred_language,
    )

    # Assign default role based on user_type
    role = find_role_by_slug(user_type)
    if role:
        assign_role(user_id=user["_id"], role_id=role["_id"], assigned_by=user["_id"])

    write_audit(
        module="auth",
        action="register",
        entity_type="user",
        entity_id=user["_id"],
        after_state={"email": email, "user_type": user_type},
        actor_id=user["_id"],
    )

    try:
        notify_admins(
            template_code="activity.user_registered",
            payload={
                "actor_name": full_name,
                "user_type": user_type.capitalize(),
                "entity_name": "New User Registration",
                "email": email,
                "phone": phone,
                "action": "Registered"
            },
            channels=["in_app", "email"] # Sends to Dashboard & Email
        )
    except Exception as e:
        log.error("Failed to send admin registration notification: %s", e)

    # Issue tokens immediately so the user can proceed
    tokens = _issue_tokens(user)
    return {"user": _safe_user(user), **tokens}


# ==================================================================
# Login — SRS FR-60, FR-65
# ==================================================================
def login(*, identifier: str, password: str, mfa_code: str | None = None) -> dict:
    user = model_authenticate(identifier, password)
    if not user:
        raise AuthenticationError("Invalid credentials.")

    if user.get("status") == "suspended":
        raise AuthenticationError("Account suspended. Contact support.")
    if user.get("status") == "deactivated":
        raise AuthenticationError("Account deactivated.")

    if user.get("mfa_enabled"):
        if not mfa_code:
            raise BadRequestError(
                "MFA code required.", details={"mfa_required": True}
            )
        if not verify_mfa_code(user.get("mfa_secret") or "", mfa_code):
            raise AuthenticationError("Invalid MFA code.")

    # Activate on first login
    if user.get("status") == "pending":
        set_status(user["_id"], "active")
        
        #  Notify user of activation
        try:
            trigger_activity_notification(
                actor_id=user["_id"],
                recipient_id=user["_id"],
                action="user_activated",
                entity_name="Account",
                extra_data={"full_name": user.get("full_name", "User")}
            )
        except Exception as e:
            log.error("Failed to send self-activation notification: %s", e)

    tokens = _issue_tokens(user)
    write_audit(
        module="auth",
        action="login",
        entity_type="user",
        entity_id=user["_id"],
        actor_id=user["_id"],
    )
    return {"user": _safe_user(user), **tokens}


# ==================================================================
#  Admin Update User Status (Suspend / Activate)
# ==================================================================
def admin_update_user_status(*, user_id: str, status: str, actor_id: str, reason: str | None = None) -> dict:
    """
    Called by Admin routes to suspend or activate a user.
    Automatically sends Omnichannel notifications.
    """
    if status not in ("active", "suspended", "deactivated"):
        raise ValidationError("Invalid status. Must be 'active', 'suspended', or 'deactivated'.")

    user = find_by_id(user_id)
    if not user:
        raise NotFoundError("User not found.")
    protect_system_admin_status(user, status)

    # 1. Update status in DB
    set_status(user["_id"], status)

    # 2. Audit the change
    write_audit(
        module="auth",
        action=f"status_changed_{status}",
        entity_type="user",
        entity_id=user["_id"],
        after_state={"status": status, "reason": reason},
        actor_id=ObjectId(actor_id),
    )

    # 3. Notify the user
    try:
        if status == "active":
            trigger_activity_notification(
                actor_id=actor_id,
                recipient_id=user_id,
                action="user_activated",
                entity_name="Account",
                extra_data={"full_name": user.get("full_name", "User")}
            )
        elif status == "suspended":
            trigger_activity_notification(
                actor_id=actor_id,
                recipient_id=user_id,
                action="user_suspended",
                entity_name="Account",
                extra_data={
                    "full_name": user.get("full_name", "User"),
                    "reason": reason or "Policy violation"
                }
            )
    except Exception as e:
        log.error("Failed to send status update notification: %s", e)

    return _safe_user(find_by_id(user_id))


# ==================================================================
# Refresh — SRS FR-132
# ==================================================================
def refresh(refresh_token: str) -> dict:
    payload = decode_token(refresh_token, expected_type="refresh")
    user_id = payload.get("sub")
    user = find_by_id(user_id)
    if not user:
        raise AuthenticationError("User not found.")
    return _issue_tokens(user)


# ==================================================================
# Logout — SRS FR-132
# ==================================================================
def logout(user_id: str) -> None:
    write_audit(
        module="auth",
        action="logout",
        entity_type="user",
        entity_id=ObjectId(user_id),
        actor_id=ObjectId(user_id),
    )


# ==================================================================
# Password reset — SRS FR-66
# ==================================================================
def request_password_reset(identifier: str) -> dict:
    user = find_by_email_or_phone(identifier)
    if not user:
        # Do not reveal whether the account exists
        return {"sent": True}

    token = generate_secure_token(32)
    _reset_tokens_col().insert_one(
        {
            "user_id": user["_id"],
            "token": token,
            "expires_at": password_reset_expiry(30),
            "used": False,
            "created_at": datetime.now(timezone.utc),
        }
    )
    # TODO: send via notification_service (Phase 5)
    log.info("Password reset issued for user=%s", user["_id"])

    # Never expose token in prod
    response = {"sent": True}
    if os.getenv("FLASK_ENV") == "development":
        response["reset_token"] = token
    return response


def confirm_password_reset(*, token: str, new_password: str) -> None:
    doc = _reset_tokens_col().find_one({"token": token, "used": False})
    if not doc:
        raise BadRequestError("Invalid or expired reset token.")
    if doc["expires_at"] < datetime.now(timezone.utc):
        raise BadRequestError("Reset token has expired.")
    if len(new_password) < 8:
        raise ValidationError("Password must be at least 8 characters.")

    set_password(doc["user_id"], new_password)
    _reset_tokens_col().update_one({"_id": doc["_id"]}, {"$set": {"used": True}})

    write_audit(
        module="auth",
        action="password_reset",
        entity_type="user",
        entity_id=doc["user_id"],
        actor_id=doc["user_id"],
    )


def change_password(*, user_id: str, old_password: str, new_password: str) -> None:
    user = find_by_id(user_id)
    if not user:
        raise NotFoundError("User not found.")
    if not verify_password(old_password, user["password_hash"]):
        raise AuthenticationError("Current password is incorrect.")
    if len(new_password) < 8:
        raise ValidationError("New password must be at least 8 characters.")
    set_password(user_id, new_password)
    write_audit(
        module="auth",
        action="password_changed",
        entity_type="user",
        entity_id=user["_id"],
        actor_id=user["_id"],
    )


# ==================================================================
# MFA — SRS FR-65
# ==================================================================
def enable_mfa(*, user_id: str) -> dict:
    user = find_by_id(user_id)
    if not user:
        raise NotFoundError("User not found.")
    secret = generate_mfa_secret()
    account_label = user.get("email") or user.get("phone") or str(user["_id"])
    uri = generate_mfa_uri(secret, account_label)
    update_user(user_id, {"mfa_secret": secret})
    return {"secret": secret, "provisioning_uri": uri}


def verify_and_activate_mfa(*, user_id: str, code: str) -> None:
    user = find_by_id(user_id)
    if not user or not user.get("mfa_secret"):
        raise BadRequestError("MFA not initiated.")
    if not verify_mfa_code(user["mfa_secret"], code):
        raise AuthenticationError("Invalid MFA code.")
    update_user(user_id, {"mfa_enabled": True})
    write_audit(
        module="auth",
        action="mfa_enabled",
        entity_type="user",
        entity_id=user["_id"],
        actor_id=user["_id"],
    )


def disable_mfa(*, user_id: str) -> None:
    update_user(user_id, {"mfa_enabled": False, "mfa_secret": None})
    write_audit(
        module="auth",
        action="mfa_disabled",
        entity_type="user",
        entity_id=ObjectId(user_id),
        actor_id=ObjectId(user_id),
    )


# ==================================================================
# Helpers
# ==================================================================
def _issue_tokens(user: dict) -> dict:
    user_id = str(user["_id"])
    roles = get_role_slugs_for_user(user_id)
    permissions = get_permission_codes_for_user(user_id)
    access = create_access_token(user_id=user_id, roles=roles, permissions=permissions)
    refresh_tok = create_refresh_token(user_id=user_id)
    return {
        "access_token": access,
        "refresh_token": refresh_tok,
        "token_type": "Bearer",
        "roles": roles,
        "permissions": permissions,
    }


def _safe_user(user: dict) -> dict:
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "phone": user["phone"],
        "full_name": user["full_name"],
        "user_type": user["user_type"],
        "status": user["status"],
        "kyc_status": user.get("kyc_status", "none"),
        "preferred_language": user.get("preferred_language", "en"),
        "mfa_enabled": user.get("mfa_enabled", False),
    }
